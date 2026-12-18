"use server";

import { auth } from "@/app/auth";
import { getActor } from "@/app/utils";
import {
  getImportProvider,
  type ImportProvider,
} from "@/components/install/import-providers";
import type { BusinessImport } from "@/components/install/import-types";
import { ServicesContainer } from "@hacado/services/container";
import { headers } from "next/headers";
import sharp from "sharp";

export async function importProviderPage(
  provider: ImportProvider,
  input: string,
): Promise<
  | {
      ok: true;
      data: BusinessImport;
      imagesImported: number;
      imagesFailed: number;
    }
  | { ok: false; code: string }
> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (
    !session?.user ||
    !(session.user as { emailVerified?: boolean }).emailVerified
  ) {
    return { ok: false, code: "unauthorized" };
  }

  if (typeof input !== "string" || input.length > 2048) {
    return { ok: false, code: "invalid_url" };
  }

  const importer = getImportProvider(provider);
  const original = importer?.validateUrl(input);
  if (!importer || !original) return { ok: false, code: "invalid_url" };

  let url: URL = original;

  try {
    const signal = AbortSignal.timeout(20000);
    let response: Response | undefined;
    for (let i = 0; i < 3; i++) {
      response = await fetch(url, {
        redirect: "manual",
        signal,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; HacadoImport/1.0)" },
        cache: "no-store",
      });

      if (response.status < 300 || response.status >= 400) break;

      const location = response.headers.get("location");
      if (!location) return { ok: false, code: "unavailable" };

      const next = new URL(location, url);
      const checked = importer.validateUrl(next.toString());
      if (!checked || !importer.isSameListing(original, checked)) {
        return { ok: false, code: "unavailable" };
      }

      url = next;
    }

    if (!response?.ok || !response.body) {
      return { ok: false, code: "unavailable" };
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      size += value.byteLength;
      if (size > 5_000_000) {
        await reader.cancel();
        return { ok: false, code: "unavailable" };
      }

      chunks.push(value);
    }

    const html = new TextDecoder().decode(Buffer.concat(chunks));
    const data = importer.parse(html, url);

    if (!data) return { ok: false, code: "unavailable" };

    // Copy public photos only from each provider's known image hosts.
    const photos = [
      ...new Set([...(data.logo ? [data.logo] : []), ...data.images]),
    ];

    const originalLogo = data.logo;
    data.logo = undefined;

    let imagesImported = 0;
    let imagesFailed = data.imagesTruncated ? 1 : 0;
    const user = session.user as { organizationId?: string; memberId?: string };
    if (photos.length && user.organizationId && user.memberId) {
      const assets = ServicesContainer(user.organizationId, true).assetsService;
      const source = await getActor();
      const imageSignal = AbortSignal.timeout(30000);
      for (const photo of photos) {
        try {
          const imageUrl = new URL(photo);
          if (!importer.isAllowedImage(imageUrl)) {
            throw new Error("Invalid image URL");
          }

          const imageResponse = await fetch(imageUrl, {
            redirect: "error",
            signal: imageSignal,
          });

          if (!imageResponse.ok || !imageResponse.body) {
            throw new Error("Image unavailable");
          }

          const imageReader = imageResponse.body.getReader();
          const imageChunks: Uint8Array[] = [];
          let imageSize = 0;
          while (true) {
            const { value, done } = await imageReader.read();
            if (done) break;

            imageSize += value.byteLength;
            if (imageSize > 5_000_000) {
              await imageReader.cancel();
              throw new Error("Image too large");
            }

            imageChunks.push(value);
          }

          const bytes = Buffer.concat(imageChunks);
          const format = (
            await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata()
          ).format;

          const extension = format === "jpeg" ? "jpg" : format;
          if (
            !extension ||
            !["jpg", "png", "webp", "gif"].includes(extension)
          ) {
            throw new Error("Unsupported image");
          }

          const mimeType = `image/${extension === "jpg" ? "jpeg" : extension}`;
          const filename = `public/${provider}-${crypto.randomUUID()}.${extension}`;
          const asset = await assets.createAsset(
            { filename, mimeType, description: data.name },
            new File([Uint8Array.from(bytes)], filename, { type: mimeType }),
            source,
          );

          if (photo === originalLogo) data.logo = `/assets/${asset.filename}`;
          else imagesImported++;
        } catch {
          imagesFailed++;
        }
      }
    } else {
      imagesFailed += photos.length;
    }

    return { ok: true, data, imagesImported, imagesFailed };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}
