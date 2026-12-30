import {
  localBusinessTypeForIndustry,
  type BusinessIndustry,
} from "@hacado/types/utils";
import type { GbpReviewItem, GbpReviewSummary } from "../../models";

export function shouldGenerateReviewsJsonLd(args: {
  enabled?: boolean;
  preview?: unknown;
  summary?: GbpReviewSummary;
  items?: GbpReviewItem[];
}) {
  if (args.enabled === false || args.preview === "true") return false;

  return (args.summary?.reviewCount ?? 0) > 0 || (args.items?.length ?? 0) > 0;
}

export type GoogleReviewsJsonLd = {
  "@context": string;
  "@graph": Record<string, unknown>[];
};

export function googleReviewsJsonLd(args: {
  websiteUrl: string;
  businessName: string;
  industry?: BusinessIndustry | null;
  mapsUri?: string;
  summary?: GbpReviewSummary;
  items: GbpReviewItem[];
}): GoogleReviewsJsonLd {
  const base = args.websiteUrl.replace(/\/$/, "");
  const businessId = `${base}/#business`;
  const business: Record<string, unknown> = {
    "@type": localBusinessTypeForIndustry(args.industry),
    "@id": businessId,
    name: args.businessName,
    url: base,
  };

  if (args.mapsUri) {
    business.sameAs = [args.mapsUri];
  }

  if (args.summary && args.summary.reviewCount > 0) {
    business.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: args.summary.averageRating,
      reviewCount: args.summary.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  const reviews = args.items.flatMap((item) => {
    if (!item.author && !item.comment && !item.rating) return [];

    const review: Record<string, unknown> = {
      "@type": "Review",
      author: {
        "@type": "Person",
        name: item.author || "Google user",
      },
      itemReviewed: { "@id": businessId },
      reviewRating: {
        "@type": "Rating",
        ratingValue: item.rating,
        bestRating: 5,
        worstRating: 1,
      },
    };

    const body = item.comment.trim();
    if (body) review.reviewBody = body;

    const published = item.createTime || item.updateTime;
    if (published) review.datePublished = published;
    if (item.permalink) review.url = item.permalink;

    return [review];
  });

  if (reviews.length) business.review = reviews;

  return {
    "@context": "https://schema.org",
    "@graph": [business],
  };
}

export function serializeGoogleReviewsJsonLd(data: GoogleReviewsJsonLd) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
