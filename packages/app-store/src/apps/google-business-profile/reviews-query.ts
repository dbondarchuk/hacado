import type { GbpReviewItem } from "./models";

export const GOOGLE_REVIEWS_ARG = "reviews";
export const GOOGLE_REVIEW_ITEM_NAME = "review";

export type ListGoogleReviewsQuery = {
  take?: number;
  sort?: "newest" | "highest";
  fiveStarOnly?: boolean;
  withTextOnly?: boolean;
};

export const isTruthyQueryParam = (value: string | null | undefined) =>
  value === "1" || value === "true";

export function selectGoogleReviews(
  items: GbpReviewItem[],
  query: ListGoogleReviewsQuery = {},
): GbpReviewItem[] {
  let next = items;

  if (query.fiveStarOnly) {
    next = next.filter((item) => item.rating === 5);
  }

  if (query.withTextOnly) {
    next = next.filter((item) => item.comment.trim().length > 0);
  }

  if (query.sort === "highest") {
    next = [...next].sort((a, b) => b.rating - a.rating);
  }

  const take = Math.min(20, Math.max(1, query.take ?? 10));
  return next.slice(0, take);
}
