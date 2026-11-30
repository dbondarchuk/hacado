import {
  buildImageVariantFilename,
  IMAGE_VARIANT_SIZES,
} from "@hacado/utils/file";
import { getRedisClient } from "../bullmq/redis-client";

export function variantCacheKey(
  organizationId: string,
  variantFilename: string,
) {
  return `asset-variant:${organizationId}:${variantFilename}`;
}

export function variantLockKey(
  organizationId: string,
  variantFilename: string,
) {
  return `asset-variant-lock:${organizationId}:${variantFilename}`;
}

/** Current keys: `photo.png@md.webp`. */
export function listImageVariantFilenames(originalFilename: string): string[] {
  return IMAGE_VARIANT_SIZES.map(({ name }) =>
    buildImageVariantFilename(originalFilename, name),
  );
}

/** Legacy keys that stripped the extension: `photo@md.webp`. */
export function listLegacyStemImageVariantFilenames(
  originalFilename: string,
): string[] {
  const parts = originalFilename.split("/");
  const basename = parts[parts.length - 1] || originalFilename;
  const dot = basename.lastIndexOf(".");
  const stem = dot > 0 ? basename.slice(0, dot) : basename;
  const dir = originalFilename.includes("/")
    ? originalFilename.slice(0, originalFilename.lastIndexOf("/") + 1)
    : "";

  return IMAGE_VARIANT_SIZES.map(({ name }) => `${dir}${stem}@${name}.webp`);
}

export async function clearImageVariantCache(
  organizationId: string,
  originalFilename: string,
): Promise<void> {
  const redis = getRedisClient();
  const variantFilenames = [
    ...listImageVariantFilenames(originalFilename),
    ...listLegacyStemImageVariantFilenames(originalFilename),
  ];

  const keys = variantFilenames.flatMap((variantFilename) => [
    variantCacheKey(organizationId, variantFilename),
    variantLockKey(organizationId, variantFilename),
  ]);

  if (keys.length) {
    await redis.del(...keys);
  }
}
