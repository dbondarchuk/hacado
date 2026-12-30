import assert from "node:assert/strict";
import { test } from "node:test";
import { dataForSelectedLocation } from "./location-data";

test("switching locations removes location data while preserving sync settings", () => {
  const data = {
    locationName: "locations/old",
    mapsUri: "https://example.com/old",
    placeId: "old-place",
    primaryCategory: { name: "old-category" },
    additionalCategories: [{ name: "old-extra" }],
    reviews: [{ id: "old", author: "A", rating: 5, comment: "" }],
    reviewSummary: { averageRating: 5, reviewCount: 1 },
    reviewsFetchedAt: "2026-01-01",
    performanceFetchedAt: "2026-01-01",
    lastPostAt: "2026-01-01",
    lastPostsFetchedAt: "2026-01-01",
    photoCount: 3,
    autoPushHours: false,
    autoPushDescription: true,
  };

  assert.deepEqual(dataForSelectedLocation(data, "locations/new"), {
    autoPushHours: false,
    autoPushDescription: true,
  });

  assert.deepEqual(dataForSelectedLocation(data, "locations/old"), data);
});
