import { getLoggerFactory } from "@hacado/logger";
import { ServicesContainer } from "@hacado/services/container";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";

export async function deleteScreenshot(
  organizationId: string,
  key: string,
  requestId?: string,
) {
  const logger = getLoggerFactory("AvoWorkerStorage", organizationId, {
    requestId,
  })("deleteScreenshot");

  logger.debug({ key, organizationId }, "Deleting screenshot");

  try {
    await ServicesContainer(organizationId).assetsStorage.deleteFile(key);
    logger.debug({ key }, "Deleted screenshot");
  } catch (error) {
    logger.error({ key, organizationId, error }, "Error deleting screenshot");

    throw error;
  }
}

export async function saveScreenshot(
  organizationId: string,
  png: Buffer,
  requestId?: string,
): Promise<string> {
  const logger = getLoggerFactory("AvoWorkerStorage", organizationId, {
    requestId,
  })("saveScreenshot");

  if (png.length > Number(process.env.AVO_SCREENSHOT_MAX_BYTES || 8_000_000)) {
    logger.error(
      { organizationId, pngLength: png.length },
      "Screenshot exceeds size limit",
    );

    throw new Error("Screenshot exceeds size limit");
  }

  const storageKey = `private/avo-inspections/${randomUUID()}.png`;
  logger.debug(
    { storageKey, bytes: png.length },
    "Saving inspection screenshot",
  );

  try {
    await ServicesContainer(organizationId).assetsStorage.saveFile(
      storageKey,
      Readable.from([png]),
      png.length,
      {
        contentType: "image/png",
        publicRead: false,
        cacheControl: "private, no-store",
      },
    );
  } catch (error) {
    logger.error(
      { err: error, storageKey },
      "Failed to store inspection screenshot",
    );

    throw error;
  }

  logger.debug(
    { storageKey, organizationId, bytes: png.length },
    "Stored private inspection screenshot",
  );

  return storageKey;
}
