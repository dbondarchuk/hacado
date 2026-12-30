import type { GbpReviewItem } from "../models";

export function newlyFetchedReviews(
  previousFetchedAt: string | undefined,
  previous: GbpReviewItem[] | undefined,
  next: GbpReviewItem[],
) {
  if (!previousFetchedAt) {
    return [];
  }

  const previousIds = new Set((previous ?? []).map((review) => review.id));
  return next.filter((review) => !previousIds.has(review.id));
}

export function unansweredReviewsAmong(reviews: GbpReviewItem[]) {
  return reviews.filter((review) => !review.reply?.trim());
}
