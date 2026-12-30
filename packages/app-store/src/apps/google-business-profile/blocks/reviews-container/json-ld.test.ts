import assert from "node:assert/strict";
import { test } from "node:test";
import type { GbpReviewItem } from "../../models";
import {
  googleReviewsJsonLd,
  serializeGoogleReviewsJsonLd,
  shouldGenerateReviewsJsonLd,
} from "./json-ld";

const items: GbpReviewItem[] = [
  {
    id: "1",
    author: "Ada </script>",
    rating: 5,
    comment: "Great <place>",
    createTime: "2026-01-02T12:00:00Z",
    permalink: "https://maps.google.com/?cid=1",
  },
  {
    id: "2",
    author: "Ben",
    rating: 4,
    comment: "",
  },
];

test("JSON-LD is off when disabled, previewing, or empty", () => {
  assert.equal(
    shouldGenerateReviewsJsonLd({
      enabled: true,
      summary: { averageRating: 4.5, reviewCount: 10 },
      items,
    }),
    true,
  );

  assert.equal(
    shouldGenerateReviewsJsonLd({
      enabled: false,
      summary: { averageRating: 4.5, reviewCount: 10 },
      items,
    }),
    false,
  );

  assert.equal(
    shouldGenerateReviewsJsonLd({
      preview: "true",
      summary: { averageRating: 4.5, reviewCount: 10 },
      items,
    }),
    false,
  );

  assert.equal(shouldGenerateReviewsJsonLd({ enabled: true }), false);
});

test("review JSON-LD uses the site business id, official summary, and review fields", () => {
  const data = googleReviewsJsonLd({
    websiteUrl: "https://studio.example.com/",
    businessName: "Studio",
    industry: "beauty",
    mapsUri: "https://maps.google.com/?cid=9",
    summary: { averageRating: 4.6, reviewCount: 12 },
    items,
  });

  const business = data["@graph"][0];
  assert.equal(business["@type"], "HealthAndBeautyBusiness");
  assert.equal(business["@id"], "https://studio.example.com/#business");
  assert.equal(business.name, "Studio");
  assert.deepEqual(business.sameAs, ["https://maps.google.com/?cid=9"]);
  assert.deepEqual(business.aggregateRating, {
    "@type": "AggregateRating",
    ratingValue: 4.6,
    reviewCount: 12,
    bestRating: 5,
    worstRating: 1,
  });

  const reviews = business.review as Record<string, unknown>[];
  assert.equal(reviews.length, 2);
  assert.equal((reviews[0].author as { name: string }).name, "Ada </script>");
  assert.equal(reviews[0].reviewBody, "Great <place>");
  assert.equal(reviews[0].datePublished, "2026-01-02T12:00:00Z");
  assert.equal(reviews[0].url, "https://maps.google.com/?cid=1");
  assert.deepEqual(reviews[0].reviewRating, {
    "@type": "Rating",
    ratingValue: 5,
    bestRating: 5,
    worstRating: 1,
  });

  assert.equal(reviews[1].reviewBody, undefined);

  const serialized = serializeGoogleReviewsJsonLd(data);
  assert.ok(!serialized.includes("</script>"));
  assert.ok(!serialized.includes("<place>"));
});
