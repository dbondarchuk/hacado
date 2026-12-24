import { getServicesContainer, getSession } from "@/app/utils";
import { analyzeVisualReference } from "@hacado/ai-avo";
import {
  checkRateLimit,
  getAIProvider,
  resolveModelForTask,
} from "@hacado/ai-core";
import { prepareAvoImage } from "@hacado/avo-runtime/image-input";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import sharp from "sharp";

export const maxDuration = 300;

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Analyze image references
 * description: Upload one to three JPEG, PNG, or WebP images, each at most 10 MiB. The total request content length must not exceed 31 MiB.
 * requestBody:
 *   required: true
 *   content:
 *     multipart/form-data:
 *       schema:
 *         type: object
 *         required:
 *           - images
 *         properties:
 *           images:
 *             type: array
 *             minItems: 1
 *             maxItems: 3
 *             items:
 *               type: string
 *               format: binary
 *           message:
 *             type: string
 * responses:
 *   "200":
 *     description: Serialized analysis and stored inspection media.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - analysis
 *             - media
 *           properties:
 *             analysis:
 *               type: string
 *             media:
 *               type: array
 *               items:
 *                 type: object
 *                 required: [storageKey, url, labelKey]
 *                 properties:
 *                   storageKey: { type: string }
 *                   url: { type: string }
 *                   labelKey: { type: string }
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "413":
 *     description: Request too large.
 *   "429":
 *     description: Rate limit exceeded.
 *   "500":
 *     description: Request failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/image-analysis")("POST");
  const session = await getSession();
  if (!session?.user?.id || !session.user.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const services = await getServicesContainer();
  const rate = checkRateLimit({
    key: `avo-images:${session.user.organizationId}:${session.user.id}`,
    limit: 20,
    windowMs: 60_000,
  });

  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  if (Number(request.headers.get("content-length") || 0) > 31 * 1024 * 1024) {
    return NextResponse.json({ error: "Invalid images" }, { status: 413 });
  }

  const savedKeys: string[] = [];
  try {
    const form = await request.formData();
    const files = form.getAll("images");
    if (
      files.length < 1 ||
      files.length > 3 ||
      files.some(
        (file) =>
          !(file instanceof File) ||
          file.size === 0 ||
          file.size > 10 * 1024 * 1024 ||
          !["image/jpeg", "image/png", "image/webp"].includes(file.type),
      )
    ) {
      return NextResponse.json({ error: "Invalid images" }, { status: 400 });
    }

    logger.debug(
      { imageCount: files.length },
      "Preparing Avo image references",
    );

    const attachments = await Promise.all(
      files.map(async (entry) => {
        const data = await prepareAvoImage(entry as File);

        return {
          type: "image" as const,
          data,
          mediaType: "image/jpeg" as const,
        };
      }),
    );

    if (request.nextUrl.searchParams.get("uploadOnly") === "true") {
      const media = [];
      for (const attachment of attachments) {
        request.signal.throwIfAborted();
        const png = await sharp(attachment.data).png().toBuffer();
        const key = `private/avo-inspections/${randomUUID()}.png`;
        await services.assetsStorage.saveFile(
          key,
          Readable.from([png]),
          png.length,
          {
            contentType: "image/png",
            publicRead: false,
            cacheControl: "private, no-store",
          },
        );

        savedKeys.push(key);
        await services.redisClient.set(
          `avo:image-owner:${session.user.organizationId}:${key}`,
          session.user.id,
        );

        media.push({
          storageKey: key,
          url: `/api/avo/inspection-assets?key=${encodeURIComponent(key)}&requestId=${encodeURIComponent(request.headers.get("x-avo-request-id") ?? "")}`,
          labelKey: "avo.images.reference",
        });
      }

      return NextResponse.json({ media });
    }

    const model = resolveModelForTask("layout_analysis");
    logger.debug(
      { imageCount: attachments.length, model: model.model },
      "Analyzing Avo images",
    );

    const provider = getAIProvider(model.provider);
    const analysis = {
      images: await Promise.all(
        attachments.map((attachment) =>
          analyzeVisualReference({
            provider,
            model: model.model,
            images: [attachment],
            message: String(
              form.get("message") || "Describe this visual reference.",
            ),
            signal: request.signal,
          }),
        ),
      ),
    };

    logger.debug(
      { imageCount: attachments.length },
      "Avo image analysis completed",
    );

    const media = [];
    for (const attachment of attachments) {
      request.signal.throwIfAborted();
      const png = await sharp(attachment.data).png().toBuffer();
      const key = `private/avo-inspections/${randomUUID()}.png`;
      await services.assetsStorage.saveFile(
        key,
        Readable.from([png]),
        png.length,
        {
          contentType: "image/png",
          publicRead: false,
          cacheControl: "private, no-store",
        },
      );

      savedKeys.push(key);
      await services.redisClient.set(
        `avo:image-owner:${session.user.organizationId}:${key}`,
        session.user.id,
      );

      media.push({
        storageKey: key,
        url: `/api/avo/inspection-assets?key=${encodeURIComponent(key)}&requestId=${encodeURIComponent(request.headers.get("x-avo-request-id") ?? "")}`,
        labelKey: "avo.images.reference",
      });
    }

    request.signal.throwIfAborted();
    logger.debug(
      { imageCount: media.length },
      "Stored analyzed Avo image references",
    );

    return NextResponse.json({ analysis: JSON.stringify(analysis), media });
  } catch (error) {
    for (const key of savedKeys) {
      await services.assetsStorage.deleteFile(key).catch(() => undefined);
      await services.redisClient
        .del(`avo:image-owner:${session.user.organizationId}:${key}`)
        .catch(() => undefined);
    }

    logger.error({ err: error }, "Avo image analysis failed");
    return NextResponse.json(
      { error: "Image analysis failed" },
      { status: 500 },
    );
  }
}
