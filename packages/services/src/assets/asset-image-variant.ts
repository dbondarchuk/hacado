import { getLoggerFactory } from "@hacado/logger";
import type { IAssetsStorage } from "@hacado/types/apps";
import {
  buildImageVariantFilename,
  IMAGE_VARIANT_SIZES,
  isAnimatedImageMetadata,
  isPublicAssetPath,
  shouldGenerateImageVariants,
  type ImageVariantSizeName,
} from "@hacado/utils/file";
import { Readable } from "stream";
import { getRedisClient } from "../bullmq/redis-client";
import { variantCacheKey, variantLockKey } from "./asset-image-variant-cache";

/** Positive cache that a variant object exists in storage. */
const VARIANT_REDIS_TTL_SECONDS = 60 * 60 * 24 * 14;
const VARIANT_LOCK_TTL_SECONDS = 60;
const VARIANT_WAIT_ATTEMPTS = 25;
const VARIANT_WAIT_MS = 200;

export type SizedImageResult =
  | { kind: "redirect"; location: string }
  | {
      kind: "body";
      body: Buffer;
      contentType: string;
      contentLength: number;
    }
  | {
      kind: "stream";
      stream: Readable;
      contentType: string;
      contentLength: number;
    };

/** @deprecated Use SizedImageResult */
export type SizedPublicImageResult = SizedImageResult;

async function bufferFromStream(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }

  return Buffer.concat(chunks);
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function renderVariantWebp(
  input: Buffer,
  width: number,
  animated: boolean,
): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  let pipeline = sharp(input, { animated }).resize({
    width,
    withoutEnlargement: true,
  });

  if (!animated) {
    pipeline = pipeline.rotate();
  }

  return pipeline.webp({ quality: 80 }).toBuffer();
}

async function renderNativeWebp(
  input: Buffer,
  animated: boolean,
): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  let pipeline = sharp(input, { animated });

  if (!animated) {
    pipeline = pipeline.rotate();
  }

  return pipeline.webp({ quality: 80 }).toBuffer();
}

/**
 * Resolve a sized raster: Redis → S3 HEAD → sharp (persist async).
 * Public assets may 302 to the CDN URL; private assets are always proxied.
 */
export async function resolveSizedImage(input: {
  organizationId: string;
  filename: string;
  size: ImageVariantSizeName;
  mimeType?: string;
  storage: IAssetsStorage;
}): Promise<SizedImageResult | null> {
  const { organizationId, filename, size, mimeType, storage } = input;
  const logger = getLoggerFactory(
    "AssetImageVariant",
    organizationId,
  )("resolveSizedImage");

  if (!shouldGenerateImageVariants({ filename, mimeType })) {
    return null;
  }

  const sizeEntry = IMAGE_VARIANT_SIZES.find((entry) => entry.name === size);
  if (!sizeEntry) {
    return null;
  }

  const isPublic = isPublicAssetPath(filename);
  const variantFilename = buildImageVariantFilename(filename, size);
  const redis = getRedisClient();
  const cacheKey = variantCacheKey(organizationId, variantFilename);
  const lockKey = variantLockKey(organizationId, variantFilename);
  const publicUrl =
    isPublic && storage.getPublicFileUrl
      ? storage.getPublicFileUrl(variantFilename)
      : null;

  const serveExisting = async (): Promise<SizedImageResult | null> => {
    if (publicUrl) {
      return { kind: "redirect", location: publicUrl };
    }

    const file = await storage.getFile(variantFilename);
    if (!file) {
      return null;
    }

    return {
      kind: "stream",
      stream: file.stream,
      contentType: "image/webp",
      contentLength: file.contentLength,
    };
  };

  try {
    if ((await redis.get(cacheKey)) === "1") {
      const existing = await serveExisting();
      if (existing) {
        return existing;
      }

      await redis.del(cacheKey);
    }
  } catch (error) {
    logger.warn(
      {
        variantFilename,
        error: error instanceof Error ? error.message : String(error),
      },
      "Redis variant cache read failed",
    );
  }

  try {
    if (await storage.checkExists(variantFilename)) {
      try {
        await redis.set(cacheKey, "1", "EX", VARIANT_REDIS_TTL_SECONDS);
      } catch {
        // cache is best-effort
      }

      const existing = await serveExisting();
      if (existing) {
        return existing;
      }
    }
  } catch (error) {
    logger.warn(
      {
        variantFilename,
        error: error instanceof Error ? error.message : String(error),
      },
      "Variant existence check failed",
    );
  }

  let gotLock = false;
  try {
    const lock = await redis.set(
      lockKey,
      "1",
      "EX",
      VARIANT_LOCK_TTL_SECONDS,
      "NX",
    );

    gotLock = lock === "OK";
  } catch (error) {
    logger.warn(
      {
        variantFilename,
        error: error instanceof Error ? error.message : String(error),
      },
      "Variant lock acquisition failed; will wait/check then generate without holding a lock",
    );
  }

  if (!gotLock) {
    for (let attempt = 0; attempt < VARIANT_WAIT_ATTEMPTS; attempt++) {
      await sleep(VARIANT_WAIT_MS);

      try {
        if ((await redis.get(cacheKey)) === "1") {
          const existing = await serveExisting();
          if (existing) {
            return existing;
          }
        }
      } catch {
        // continue waiting
      }

      try {
        if (await storage.checkExists(variantFilename)) {
          try {
            await redis.set(cacheKey, "1", "EX", VARIANT_REDIS_TTL_SECONDS);
          } catch {
            // ignore
          }

          const existing = await serveExisting();
          if (existing) {
            return existing;
          }
        }
      } catch {
        // continue waiting
      }
    }
  }

  const original = await storage.getFile(filename);
  if (!original) {
    if (gotLock) {
      try {
        await redis.del(lockKey);
      } catch {
        // ignore
      }
    }

    return null;
  }

  const sourceBuffer = await bufferFromStream(original.stream);
  const sharp = (await import("sharp")).default;
  const meta = await sharp(sourceBuffer, { animated: true }).metadata();
  const animated = isAnimatedImageMetadata(meta);
  const sourceWidth = meta.width ?? 0;
  const oversized = sourceWidth > 0 && sizeEntry.width > sourceWidth;
  const body = oversized
    ? await renderNativeWebp(sourceBuffer, animated)
    : await renderVariantWebp(sourceBuffer, sizeEntry.width, animated);

  void (async () => {
    try {
      await storage.saveFile(
        variantFilename,
        Readable.from(body),
        body.length,
        {
          contentType: "image/webp",
          publicRead: isPublic,
          cacheControl: isPublic
            ? "public, max-age=31536000, immutable"
            : undefined,
        },
      );

      await redis.set(cacheKey, "1", "EX", VARIANT_REDIS_TTL_SECONDS);
      logger.info(
        { variantFilename, size, isPublic },
        "Stored on-demand image variant",
      );
    } catch (error) {
      logger.error(
        {
          variantFilename,
          error: error instanceof Error ? error.message : String(error),
        },
        "Failed to persist on-demand image variant",
      );
    } finally {
      if (gotLock) {
        try {
          await redis.del(lockKey);
        } catch {
          // ignore
        }
      }
    }
  })();

  return {
    kind: "body",
    body,
    contentType: "image/webp",
    contentLength: body.length,
  };
}
