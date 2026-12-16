import { getLoggerFactory } from "@hacado/logger";
import type { Response } from "playwright";
import sharp from "sharp";

/** Decode the original response received through the validated browser proxy. */
export async function readReferenceImage(
  response: Pick<Response, "headers" | "body"> | null,
  requestId?: string,
): Promise<{ png: Buffer; width: number; height: number }> {
  const logger = getLoggerFactory("AvoWorkerReferenceImage", undefined, {
    requestId,
  })("readReferenceImage");

  if (!response) throw new Error("Screenshot image unavailable");

  const headers = response.headers();
  const mediaType = headers["content-type"]
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  const formats: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpeg",
    "image/webp": "webp",
    "image/gif": "gif",
  };

  if (!mediaType || !formats[mediaType]) {
    throw new Error("Screenshot link must point directly to an image");
  }

  const maxBytes = Number(process.env.AVO_PAGE_MAX_BYTES || 5_000_000);
  if (Number(headers["content-length"] || 0) > maxBytes) {
    throw new Error("Reference image exceeds size limit");
  }

  const bytes = await response.body();
  if (!bytes.length || bytes.length > maxBytes) {
    throw new Error("Reference image exceeds size limit");
  }

  const image = sharp(bytes, { limitInputPixels: 40_000_000 });
  const metadata = await image.metadata();
  if (metadata.format !== formats[mediaType]) {
    throw new Error("Invalid reference image content");
  }

  const maxOutputBytes = Math.min(
    Number(process.env.AVO_SCREENSHOT_MAX_BYTES || 8_000_000),
    8_000_000,
  );

  if (!Number.isSafeInteger(maxOutputBytes) || maxOutputBytes < 1024) {
    throw new Error("Invalid screenshot size limit");
  }

  let { data, info } = await image
    .rotate()
    .png({ compressionLevel: 9 })
    .toBuffer({ resolveWithObject: true });

  while (data.length > maxOutputBytes) {
    const scale = Math.min(0.9, Math.sqrt(maxOutputBytes / data.length) * 0.9);

    const width = Math.max(1, Math.floor(info.width * scale));
    const height = Math.max(1, Math.floor(info.height * scale));
    logger.debug(
      {
        event: "function.progress",
        stage: "resizing",
        encodedBytes: data.length,
        maxOutputBytes,
        width,
        height,
      },
      "Resizing reference image to fit private storage",
    );

    ({ data, info } = await image
      .clone()
      .rotate()
      .resize({ width, height, fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 9 })
      .toBuffer({ resolveWithObject: true }));
  }

  logger.debug(
    {
      event: "function.progress",
      stage: "encoded",
      bytes: data.length,
      width: info.width,
      height: info.height,
    },
    "Reference image ready for storage",
  );

  return { png: data, width: info.width, height: info.height };
}
