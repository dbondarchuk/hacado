import { stockMediaApi } from "@hacado/api-sdk/admin/stock-media";
import type { Design, Paint } from "../designer/lib/types";
import { toAbsoluteImageUrl } from "./absolute-image-url";
import type { GiftCardAiProposal } from "./schema";

async function resolveStockUrl(query: string): Promise<string | undefined> {
  try {
    const search = await stockMediaApi.search({
      provider: "unsplash",
      type: "photo",
      query: query.trim(),
      page: 1,
      limit: 1,
    });

    const photo = search.items[0];
    if (!photo) return undefined;

    void stockMediaApi
      .trackDownload({
        provider: "unsplash",
        downloadLocation: photo.downloadLocation,
      })
      .catch(() => undefined);

    return photo.urls.regular;
  } catch {
    return undefined;
  }
}

function absolutizePaint(
  paint: Paint | undefined,
  websiteUrl: string,
): Paint | undefined {
  if (!paint || paint.type !== "image") return paint;

  const src = toAbsoluteImageUrl(paint.image?.src, websiteUrl);
  if (!src) return { type: "none" };

  return {
    ...paint,
    image: {
      ...paint.image,
      src,
    },
  };
}

export async function resolveGiftCardProposalImages(
  proposal: GiftCardAiProposal,
  websiteUrl: string,
  search: (query: string) => Promise<string | undefined> = resolveStockUrl,
): Promise<Design> {
  const design = structuredClone(proposal.design) as Design;
  const queryById = new Map(
    (proposal.imageQueries ?? []).map((entry) => [entry.id, entry.query]),
  );

  await Promise.all(
    design.elements.map(async (element) => {
      if (element.type === "image") {
        const query = queryById.get(element.id);
        if (query?.trim()) {
          const url = await search(query);
          if (url) {
            element.src = url;
            return;
          }
        }

        element.src = toAbsoluteImageUrl(element.src, websiteUrl) ?? "";
        return;
      }

      if (element.type === "shape") {
        element.styles = {
          ...element.styles,
          fillPaint: absolutizePaint(element.styles.fillPaint, websiteUrl),
          strokePaint: absolutizePaint(element.styles.strokePaint, websiteUrl),
        };
      }
    }),
  );

  if (design.canvas.background?.type === "image") {
    let src: string | undefined;

    if (proposal.canvasBackgroundImageQuery?.trim()) {
      src = await search(proposal.canvasBackgroundImageQuery);
    }

    src =
      src ??
      toAbsoluteImageUrl(design.canvas.background.image?.src, websiteUrl);

    if (src) {
      design.canvas.background = {
        ...design.canvas.background,
        image: {
          ...(design.canvas.background.image ?? { src }),
          src,
        },
      };
    } else {
      design.canvas.background = undefined;
    }
  }

  return design;
}

export async function resolveStockPhotoUrl(
  query: string,
): Promise<string | undefined> {
  return resolveStockUrl(query);
}
