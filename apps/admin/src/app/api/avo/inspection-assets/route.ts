import { getServicesContainer, getSession } from "@/app/utils";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Get an Avo inspection image
 * parameters:
 *   - name: key
 *     in: query
 *     required: true
 *     schema:
 *       type: string
 *     description: Inspection media storage key.
 * responses:
 *   "200":
 *     description: Inspection image.
 *     content:
 *       image/png:
 *         schema:
 *           type: string
 *           format: binary
 *   "401":
 *     description: Authentication required.
 *   "404":
 *     description: Image not found or not accessible.
 *   "413":
 *     description: Image too large.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/inspection-assets")("GET");
  try {
    const session = await getSession();
    if (!session?.user?.id || !session.user.organizationId) {
      return new NextResponse(null, { status: 401 });
    }

    const key = request.nextUrl.searchParams.get("key") || "";
    if (!/^private\/avo-inspections\/[a-f\d-]+\.png$/i.test(key)) {
      return new NextResponse(null, { status: 404 });
    }

    const services = await getServicesContainer();
    const owner = await services.redisClient.get(
      `avo:image-owner:${session.user.organizationId}:${key}`,
    );

    if (owner && owner !== session.user.id) {
      return new NextResponse(null, { status: 404 });
    }

    logger.debug({ storageKey: key }, "Loading Avo inspection image");
    const file = await services.assetsStorage.getFile(key);
    if (!file) return new NextResponse(null, { status: 404 });

    const bytes: Uint8Array[] = [];
    let length = 0;
    for await (const chunk of file.stream) {
      const data = new Uint8Array(chunk);
      length += data.byteLength;
      if (length > 8_000_000) return new NextResponse(null, { status: 413 });

      bytes.push(data);
    }

    logger.debug(
      { storageKey: key, bytes: length },
      "Loaded Avo inspection image",
    );

    return new NextResponse(
      new Uint8Array(Buffer.concat(bytes.map((part) => Buffer.from(part)))),
      {
        headers: {
          "content-type": "image/png",
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to load Avo inspection image");
    throw error;
  }
}

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Release Avo inspection images
 * description: Deletes accessible inspection images; keys owned by other users are skipped.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - keys
 *         properties:
 *           keys:
 *             type: array
 *             maxItems: 100
 *             items:
 *               type: string
 *               pattern: ^private/avo-inspections/[a-fA-F0-9-]+\.png$
 * responses:
 *   "200":
 *     description: Release processed.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - released
 *           properties:
 *             released:
 *               const: true
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/inspection-assets")("POST");
  const session = await getSession();
  if (!session?.user?.id || !session.user.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    keys?: unknown;
  } | null;

  const keys = body?.keys;
  if (
    !Array.isArray(keys) ||
    keys.length > 100 ||
    !keys.every(
      (key) =>
        typeof key === "string" &&
        /^private\/avo-inspections\/[a-f\d-]+\.png$/i.test(key),
    )
  ) {
    return NextResponse.json({ error: "Invalid media keys" }, { status: 400 });
  }

  const services = await getServicesContainer();
  logger.debug({ imageCount: keys.length }, "Releasing Avo inspection images");
  for (const key of new Set(keys as string[])) {
    const owner = await services.redisClient.get(
      `avo:image-owner:${session.user.organizationId}:${key}`,
    );

    if (owner && owner !== session.user.id) continue;

    try {
      await services.assetsStorage.deleteFile(key);
      await services.redisClient.del(
        `avo:image-owner:${session.user.organizationId}:${key}`,
      );
    } catch (error) {
      logger.error({ key, error }, "Failed to release Avo media");
    }
  }

  logger.debug({ imageCount: keys.length }, "Released Avo inspection images");
  return NextResponse.json({ released: true });
}
