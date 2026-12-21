import { getServicesContainer } from "@/app/utils";
import {
  buildPublicObjectUrl,
  getS3Configuration,
} from "@hacado/services/s3-assets-storage";
import type { SizedPublicImageResult } from "@hacado/types/services";
import {
  isPublicAssetPath,
  parseImageVariantPath,
  parseImageVariantSizeName,
  shouldGenerateImageVariants,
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

function responseFromSizedResult(result: SizedPublicImageResult): NextResponse {
  if (result.kind === "redirect") {
    return NextResponse.redirect(result.location, 302);
  }

  if (result.kind === "body") {
    return new NextResponse(new Uint8Array(result.body), {
      status: 200,
      headers: {
        "content-type": result.contentType,
        "content-length": `${result.contentLength}`,
        "content-disposition": "inline",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  return new NextResponse(streamFile(result.stream), {
    status: 200,
    headers: {
      "content-type": result.contentType,
      "content-length": `${result.contentLength}`,
      "content-disposition": "inline",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

/**
 * @openapi
 * tags:
 *   - Assets
 * summary: Retrieve an asset file
 * description: The catch-all slug is an asset path and can contain multiple segments. A missing path returns 404. Depending on storage configuration and image variants, the response may redirect to a public asset URL. API keys are not accepted on this non-API route.
 * parameters:
 *   - name: inline
 *     in: query
 *     schema:
 *       type: string
 *     description: When present, request inline disposition.
 *   - name: size
 *     in: query
 *     schema:
 *       type: string
 *     description: Optional supported image variant size.
 * responses:
 *   "200":
 *     description: Asset bytes.
 *     content:
 *       application/octet-stream:
 *         schema:
 *           type: string
 *           format: binary
 *   "301":
 *     description: Redirect to public object storage.
 *   "302":
 *     description: Redirect to a sized image.
 *   "404":
 *     description: Asset or path not found.
 */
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

  const s3Config = getS3Configuration();
  const pathVariant = parseImageVariantPath(filePath);
  const size =
    parseImageVariantSizeName(request.nextUrl.searchParams.get("size")) ??
    pathVariant?.size;

  const assetPath = pathVariant?.stemPath ?? filePath;

  if (size && shouldGenerateImageVariants({ filename: assetPath })) {
    const sized = await servicesContainer.assetsService.resolveSizedImage(
      assetPath,
      size,
    );

    if (sized) {
      return responseFromSizedResult(sized);
    }
  }

  if (!size && isPublicAssetPath(filePath) && s3Config.publicUrlBase) {
    const org = await servicesContainer.organizationService.getOrganization();
    if (org?._id) {
      const location = buildPublicObjectUrl(s3Config, org._id, filePath);
      if (location) {
        return NextResponse.redirect(location, 301);
      }
    }
  }

  if (
    size &&
    isPublicAssetPath(assetPath) &&
    s3Config.publicUrlBase &&
    !shouldGenerateImageVariants({ filename: assetPath })
  ) {
    const org = await servicesContainer.organizationService.getOrganization();
    if (org?._id) {
      const location = buildPublicObjectUrl(s3Config, org._id, assetPath);
      if (location) {
        return NextResponse.redirect(location, 301);
      }
    }
  }

  // Path-encoded variants (`…@md.webp`): try that storage key before the stem.
  let result = pathVariant
    ? await servicesContainer.assetsService.streamAsset(filePath)
    : null;

  if (!result) {
    result = await servicesContainer.assetsService.streamAsset(
      size ? assetPath : filePath,
    );
  }

  if (!result) {
    return notFound();
  }

  const { asset, stream } = result;

  // Legacy library path → public/: CDN redirect. Never for sized/variant requests.
  if (
    !size &&
    !pathVariant &&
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
  const fileName = path.basename(size ? assetPath : filePath);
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
