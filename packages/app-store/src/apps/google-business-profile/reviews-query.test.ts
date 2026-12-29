import assert from "node:assert/strict";
import { test } from "node:test";
import type { GbpReviewItem } from "./models";
import { selectGoogleReviews } from "./reviews-query";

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
