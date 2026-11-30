import { getServicesContainer } from "@/app/utils";
import {
  buildPublicObjectUrl,
  getS3Configuration,
} from "@hacado/services/s3-assets-storage";
import {
  isPublicAssetPath,
  isPublicImageVariantPath,
} from "@hacado/utils/file";
import { notFound } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { Readable, ReadableOptions } from "stream";

export const dynamic = "force-dynamic";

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

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/assets/[[...slug]]">,
): Promise<NextResponse> {
  const params = await ctx.params;
  const servicesContainer = await getServicesContainer();
  const filePath = params.slug?.join("/");
  if (!filePath) {
    return notFound();
  }

  // Admin is session-authenticated via org headers.
  // Redirect public keys (including variants) when CDN base is set.
  const s3Config = getS3Configuration();
  if (isPublicAssetPath(filePath) && s3Config.publicUrlBase) {
    const org = await servicesContainer.organizationService.getOrganization();
    if (org?._id) {
      const location = buildPublicObjectUrl(s3Config, org._id, filePath);
      if (location) {
        return NextResponse.redirect(location, 301);
      }
    }
  }

  const result = await servicesContainer.assetsService.streamAsset(filePath);
  if (!result) {
    return notFound();
  }

  const { asset, stream } = result;

  if (
    !isPublicImageVariantPath(filePath) &&
    isPublicAssetPath(asset.filename) &&
    asset.filename !== filePath &&
    s3Config.publicUrlBase
  ) {
    const org = await servicesContainer.organizationService.getOrganization();
    if (org?._id) {
      const location = buildPublicObjectUrl(s3Config, org._id, asset.filename);
      if (location) {
        return NextResponse.redirect(location, 301);
      }
    }
  }

  const contentType = asset.mimeType;
  const inline = request.nextUrl.searchParams.has("inline");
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
