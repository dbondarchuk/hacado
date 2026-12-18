"use server";

import { auth } from "@/app/auth";
import { getActor } from "@/app/utils";
import {
  parseBooksyPage,
  type BooksyImport,
} from "@/components/install/booksy";
import { ServicesContainer } from "@hacado/services/container";
import { headers } from "next/headers";
import sharp from "sharp";

export async function importBooksyPage(input: string): Promise<
  | {
      ok: true;
      data: BooksyImport;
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

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return { ok: false, code: "invalid_url" };
  }

  if (
    url.protocol !== "https:" ||
    !["booksy.com", "www.booksy.com"].includes(url.hostname.toLowerCase()) ||
    url.port ||
    url.username ||
    url.password
  ) {
    return { ok: false, code: "invalid_url" };
  }

  const match = url.pathname.match(
    /^\/[a-z]{2}-[a-z]{2}\/(\d+)_[a-z0-9_-]+\/?$/i,
  );

  if (!match) return { ok: false, code: "invalid_url" };

  url.search = "";
  url.hash = "";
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
      const nextId = next.pathname.match(
        /^\/[a-z]{2}-[a-z]{2}\/(\d+)_[a-z0-9_-]+\/?$/i,
      )?.[1];

      if (
        next.protocol !== "https:" ||
        !["booksy.com", "www.booksy.com"].includes(
          next.hostname.toLowerCase(),
        ) ||
        next.port ||
        next.username ||
        next.password ||
        nextId !== match[1]
      ) {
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
    const data = parseBooksyPage(html, match[1]!);
    if (!data) return { ok: false, code: "unavailable" };

    // Copy public photos to the business's own media library. Only Booksy's
    // known image CDN is accepted, with no redirects and a limit per image.
    const photos = [
      ...new Set([...(data.logo ? [data.logo] : []), ...data.images]),
    ];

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
          if (
            imageUrl.protocol !== "https:" ||
            imageUrl.hostname !== "d2zdpiztbgorvt.cloudfront.net" ||
            imageUrl.port ||
            imageUrl.username ||
            imageUrl.password
          ) {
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
          const filename = `public/booksy-${crypto.randomUUID()}.${extension}`;
          const asset = await assets.createAsset(
            { filename, mimeType, description: data.name },
            new File([Uint8Array.from(bytes)], filename, { type: mimeType }),
            source,
          );

          if (photo === data.logo) data.logo = `/assets/${asset.filename}`;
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
