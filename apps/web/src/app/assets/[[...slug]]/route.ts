import { getOrganizationId, getServicesContainer } from "@/utils/utils";
import {
  buildPublicObjectUrl,
  getS3Configuration,
} from "@hacado/services/s3-assets-storage";
import {
  isPublicAssetPath,
  isPublicImageVariantPath,
} from "@hacado/utils/file";
import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { Readable, ReadableOptions } from "stream";

function streamFile(
  downloadStream: Readable,
  _options?: ReadableOptions,
): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      downloadStream.on("data", (chunk: Buffer | string) =>
        controller.enqueue(
          new Uint8Array(
            typeof chunk === "string" ? Buffer.from(chunk, "utf-8") : chunk,
          ),
        ),
      );

      downloadStream.on("end", () => controller.close());
      downloadStream.on("error", (error: NodeJS.ErrnoException) =>
        controller.error(error),
      );
    },
    cancel() {
      downloadStream.destroy();
    },
  });
}

type Props = RouteContext<"/assets/[[...slug]]">;

export async function GET(
  request: NextRequest,
  props: Props,
): Promise<NextResponse> {
  const params = await props.params;
  const filePath = params?.slug?.join("/");
  if (!filePath) {
    return new NextResponse(null, { status: 404 });
  }

  const s3Config = getS3Configuration();
  const organizationId = await getOrganizationId();

  // Fast path: public prefix + public URL base → redirect without streaming.
  // Includes variant keys (`public/….ext@sm.webp`) — they are not Mongo rows.
  if (isPublicAssetPath(filePath) && s3Config.publicUrlBase && organizationId) {
    const location = buildPublicObjectUrl(s3Config, organizationId, filePath);
    if (location) {
      return NextResponse.redirect(location, 301);
    }
  }

  const servicesContainer = await getServicesContainer();
  const result = await servicesContainer.assetsService.streamAsset(filePath);
  if (!result) {
    return new NextResponse(null, { status: 404 });
  }

  const { asset, stream } = result;

  // Legacy library path resolved to public/ — redirect when CDN base is set.
  if (
    !isPublicImageVariantPath(filePath) &&
    isPublicAssetPath(asset.filename) &&
    asset.filename !== filePath &&
    s3Config.publicUrlBase &&
    organizationId
  ) {
    const location = buildPublicObjectUrl(
      s3Config,
      organizationId,
      asset.filename,
    );

    if (location) {
      return NextResponse.redirect(location, 301);
    }
  }

  const contentType = asset.mimeType;
  const isImage = contentType.startsWith("image/");
  const inline = isImage || request.nextUrl.searchParams.has("inline");
  const fileName = path.basename(filePath);
  const data = streamFile(stream);

  return new NextResponse(data, {
    status: 200,
    headers: new Headers({
      "content-disposition": inline
        ? "inline"
        : `attachment; filename=${fileName}`,
      "content-type": contentType,
      "content-length": `${asset.size}`,
      "Cache-Control": `public, max-age=31536000, immutable`,
    }),
  });
}
