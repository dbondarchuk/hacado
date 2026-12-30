import assert from "node:assert/strict";
import { it } from "node:test";
import type { GbpReviewItem } from "../models";
import { newlyFetchedReviews, unansweredReviewsAmong } from "./reviews-diff";

function review(
  id: string,
  comment: string,
  reply?: string,
  rating = 5,
): GbpReviewItem {
  return { id, reviewId: id, author: id, rating, comment, reply };
}

it("skips new-review detection on the first Google reviews fetch", () => {
  assert.deepEqual(
    newlyFetchedReviews(undefined, undefined, [review("a", "Great")]),
    [],
  );
});

it("returns reviews that were not in the previous cache", () => {
  assert.deepEqual(
    newlyFetchedReviews(
      "2026-01-01T00:00:00Z",
      [review("a", "Great")],
      [review("a", "Great"), review("b", "Okay")],
    ).map((item) => item.id),
    ["b"],
  );
});

it("keeps unanswered reviews including star-only reviews", () => {
  assert.deepEqual(
    unansweredReviewsAmong([
      review("a", "Great"),
      review("b", "Thanks", "You're welcome"),
      review("c", ""),
    ]).map((item) => item.id),
    ["a", "c"],
  );
});
