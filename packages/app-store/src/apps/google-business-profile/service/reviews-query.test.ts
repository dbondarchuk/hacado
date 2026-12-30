import assert from "node:assert/strict";
import { test } from "node:test";
import type { GbpReviewItem } from "../models";
import {
  selectGoogleReviews,
  sortGoogleReviews,
  storedReviewsMissingMedia,
} from "./reviews-query";

const review = (
  id: string,
  rating: number,
  comment: string,
): GbpReviewItem => ({
  id,
  author: id,
  rating,
  comment,
});

const items = [
  review("a", 5, "Great"),
  review("b", 4, "Fine"),
  review("c", 5, ""),
  review("d", 5, "   "),
  review("e", 3, "Meh"),
];

test("selectGoogleReviews keeps newest order and take", () => {
  assert.deepEqual(
    selectGoogleReviews(items, { take: 2 }).map((item) => item.id),
    ["a", "b"],
  );
});

test("selectGoogleReviews filters five-star reviews", () => {
  assert.deepEqual(
    selectGoogleReviews(items, { fiveStarOnly: true, take: 10 }).map(
      (item) => item.id,
    ),
    ["a", "c", "d"],
  );
});

test("selectGoogleReviews filters reviews with text", () => {
  assert.deepEqual(
    selectGoogleReviews(items, { withTextOnly: true, take: 10 }).map(
      (item) => item.id,
    ),
    ["a", "b", "e"],
  );
});

test("selectGoogleReviews combines five-star and text filters", () => {
  assert.deepEqual(
    selectGoogleReviews(items, {
      fiveStarOnly: true,
      withTextOnly: true,
      take: 10,
    }).map((item) => item.id),
    ["a"],
  );
});

test("selectGoogleReviews sorts by highest after filtering", () => {
  assert.deepEqual(
    selectGoogleReviews(items, {
      withTextOnly: true,
      sort: "highest",
      take: 10,
    }).map((item) => item.id),
    ["a", "b", "e"],
  );
});

test("sortGoogleReviews puts newest first", () => {
  const dated: GbpReviewItem[] = [
    { ...review("old", 5, "Old"), createTime: "2024-01-01T00:00:00.000Z" },
    { ...review("new", 4, "New"), createTime: "2026-01-01T00:00:00.000Z" },
    { ...review("mid", 3, "Mid"), createTime: "2025-06-01T00:00:00.000Z" },
  ];

  assert.deepEqual(
    sortGoogleReviews(dated, "newest").map((item) => item.id),
    ["new", "mid", "old"],
  );
});

test("sortGoogleReviews puts unanswered first then newest", () => {
  const dated: GbpReviewItem[] = [
    {
      ...review("answered-new", 5, "Thanks"),
      createTime: "2026-01-01T00:00:00.000Z",
      reply: "Welcome",
    },
    {
      ...review("unanswered-old", 4, "Hmm"),
      createTime: "2024-01-01T00:00:00.000Z",
    },
    {
      ...review("unanswered-new", 3, "Ok"),
      createTime: "2025-06-01T00:00:00.000Z",
    },
  ];

  assert.deepEqual(
    sortGoogleReviews(dated, "unanswered").map((item) => item.id),
    ["unanswered-new", "unanswered-old", "answered-new"],
  );
});

test("storedReviewsMissingMedia detects reviews cached before media fields", () => {
  assert.equal(storedReviewsMissingMedia(items), true);
  assert.equal(
    storedReviewsMissingMedia([{ ...items[0]!, profilePhotoUrl: undefined }]),
    false,
  );

  assert.equal(
    storedReviewsMissingMedia([{ ...items[0]!, photoUrls: [] }]),
    false,
  );
});
