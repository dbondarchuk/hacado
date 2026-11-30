import { getLoggerFactory } from "@hacado/logger";
import { AssetEntity } from "@hacado/types/assets";
import {
  buildImageVariantFilename,
  IMAGE_VARIANT_SIZES,
  isAnimatedImageMetadata,
  isPublicAssetPath,
  shouldGenerateImageVariants,
} from "@hacado/utils/file";
import sharp from "sharp";
import { Readable } from "stream";
import { ASSETS_COLLECTION_NAME } from "../collections";
import { getDbConnection } from "../database";
import type { CoreJobProcessor } from "./processors";

type Payload = {
  assetId?: string;
};

async function bufferFromStream(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }

  return Buffer.concat(chunks);
}

/** Resize to WebP; keep all frames when the source is animated (GIF / animated WebP). */
async function renderVariantWebp(
  input: Buffer,
  width: number,
  animated: boolean,
): Promise<Buffer> {
  let pipeline = sharp(input, { animated }).resize({
    width,
    withoutEnlargement: true,
  });

  // EXIF rotate is for still photos; skip on multi-frame to avoid breaking animation.
  if (!animated) {
    pipeline = pipeline.rotate();
  }

  return pipeline.webp({ quality: 80 }).toBuffer();
}

/** Native-dimension WebP for slots larger than the source. */
async function renderNativeWebp(
  input: Buffer,
  animated: boolean,
): Promise<Buffer> {
  let pipeline = sharp(input, { animated });

  if (!animated) {
    pipeline = pipeline.rotate();
  }

  return pipeline.webp({ quality: 80 }).toBuffer();
}

export const processAssetImageVariantsCoreJob: CoreJobProcessor = async ({
  organizationId,
  jobId,
  services,
  payload,
}) => {
  const logger = getLoggerFactory("CoreJobs/AssetImageVariants")("process");
  const { assetId } = (payload ?? {}) as Payload;

  if (!assetId) {
    logger.warn({ jobId, organizationId }, "Missing assetId in payload");
    return;
  }

  const asset = await services.assetsService.getAsset(assetId);
  if (!asset) {
    logger.warn({ jobId, assetId }, "Asset not found");
    return;
  }

  if (
    !isPublicAssetPath(asset.filename) ||
    !shouldGenerateImageVariants(asset.mimeType, asset.filename)
  ) {
    logger.debug(
      { jobId, assetId, filename: asset.filename, mimeType: asset.mimeType },
      "Skipping non-public or non-raster image asset",
    );

    return;
  }

  if (asset.variants?.status === "ready" && asset.variants.widths) {
    logger.debug({ jobId, assetId }, "Variants already ready");
    return;
  }

  logger.info(
    { jobId, assetId, filename: asset.filename },
    "Generating variants",
  );

  try {
    const file = await services.assetsStorage.getFile(asset.filename);
    if (!file) {
      throw new Error("Original file missing in storage");
    }

    const input = await bufferFromStream(file.stream);
    const meta = await sharp(input, { animated: true }).metadata();
    const animated = isAnimatedImageMetadata(meta);
    const sourceWidth = meta.width ?? 0;
    const widths: Record<string, string> = {};
    const nativeOutput = await renderNativeWebp(input, animated);

    logger.debug(
      { jobId, assetId, animated, pages: meta.pages, sourceWidth },
      "Image metadata for variants",
    );

    for (const { name, width } of IMAGE_VARIANT_SIZES) {
      const variantFilename = buildImageVariantFilename(asset.filename, name);
      const oversized = sourceWidth > 0 && width > sourceWidth;
      const output = oversized
        ? nativeOutput
        : await renderVariantWebp(input, width, animated);

      await services.assetsStorage.saveFile(
        variantFilename,
        Readable.from(output),
        output.length,
        {
          contentType: "image/webp",
          publicRead: true,
          cacheControl: "public, max-age=31536000, immutable",
        },
      );

      widths[name] = variantFilename;
    }

    const db = await getDbConnection();
    await db.collection<AssetEntity>(ASSETS_COLLECTION_NAME).updateOne(
      { _id: assetId, organizationId },
      {
        $set: {
          variants: {
            status: "ready",
            widths,
            ...(sourceWidth > 0 ? { sourceWidth } : {}),
            ...(animated ? { animated: true } : {}),
          },
        },
      },
    );

    logger.info(
      { jobId, assetId, widths: Object.keys(widths), animated },
      "Asset image variants ready",
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(
      { jobId, assetId, error: message },
      "Variant generation failed",
    );

    const db = await getDbConnection();
    await db.collection<AssetEntity>(ASSETS_COLLECTION_NAME).updateOne(
      { _id: assetId, organizationId },
      {
        $set: {
          variants: {
            status: "failed",
            error: message,
          },
        },
      },
    );

    throw error;
  }
};
