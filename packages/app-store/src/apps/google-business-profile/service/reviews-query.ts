import type { GbpReviewItem } from "../models";

export const GOOGLE_REVIEWS_ARG = "reviews";
export const GOOGLE_REVIEW_ITEM_NAME = "review";

export type GoogleReviewsSort = "newest" | "highest" | "unanswered";

export type ListGoogleReviewsQuery = {
  take?: number;
  sort?: GoogleReviewsSort;
  fiveStarOnly?: boolean;
  withTextOnly?: boolean;
  unansweredOnly?: boolean;
  all?: boolean;
  refresh?: boolean;
};

export const reviewHasReply = (review: GbpReviewItem) =>
  Boolean(review.reply?.trim());

export const reviewCreatedAtMs = (review: GbpReviewItem) => {
  const raw = review.createTime || review.updateTime;
  if (!raw) return 0;

  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
};

export function sortGoogleReviews(
  items: GbpReviewItem[],
  sort: GoogleReviewsSort = "newest",
): GbpReviewItem[] {
  const next = [...items];

  if (sort === "highest") {
    return next.sort((a, b) => {
      const ratingDiff = b.rating - a.rating;
      if (ratingDiff !== 0) return ratingDiff;

      return reviewCreatedAtMs(b) - reviewCreatedAtMs(a);
    });
  }

  if (sort === "unanswered") {
    return next.sort((a, b) => {
      const unansweredDiff =
        Number(reviewHasReply(a)) - Number(reviewHasReply(b));

      if (unansweredDiff !== 0) return unansweredDiff;

      return reviewCreatedAtMs(b) - reviewCreatedAtMs(a);
    });
  }

  return next.sort((a, b) => reviewCreatedAtMs(b) - reviewCreatedAtMs(a));
}

export const isTruthyQueryParam = (value: string | null | undefined) =>
  value === "1" || value === "true";

/** Cached reviews stored before avatars/photos were mapped. */
export function storedReviewsMissingMedia(
  reviews: GbpReviewItem[] | undefined,
) {
  return (reviews ?? []).some(
    (review) =>
      !Object.hasOwn(review, "profilePhotoUrl") &&
      !Object.hasOwn(review, "photoUrls"),
  );
}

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

  if (query.unansweredOnly) {
    next = next.filter((item) => !item.reply?.trim());
  }

  if (query.sort) {
    next = sortGoogleReviews(next, query.sort);
  }

  if (query.all) {
    return next;
  }

  const take = Math.min(20, Math.max(1, query.take ?? 10));
  return next.slice(0, take);
}
