import type {
  GbpMediaItem,
  GbpPerformanceSnapshot,
  GbpPost,
  GbpReviewItem,
  GbpReviewSummary,
  ListingDiffRow,
  ListingField,
} from ".";

/** Google Business Profile domain events (emitted from app-store). */

export const GBP_REVIEWS_UPDATED_EVENT_TYPE =
  "googleBusinessProfile.reviews.updated" as const;

export const GBP_POSTS_UPDATED_EVENT_TYPE =
  "googleBusinessProfile.posts.updated" as const;

export const GBP_PERFORMANCE_UPDATED_EVENT_TYPE =
  "googleBusinessProfile.performance.updated" as const;

export const GBP_LISTING_UPDATED_EVENT_TYPE =
  "googleBusinessProfile.listing.updated" as const;

export const GBP_POST_CREATED_EVENT_TYPE =
  "googleBusinessProfile.post.created" as const;

export const GBP_POST_UPDATED_EVENT_TYPE =
  "googleBusinessProfile.post.updated" as const;

export const GBP_SETTINGS_UPDATED_EVENT_TYPE =
  "googleBusinessProfile.settings.updated" as const;

export const GBP_PHOTO_CREATED_EVENT_TYPE =
  "googleBusinessProfile.photo.created" as const;

export const GBP_PHOTO_DELETED_EVENT_TYPE =
  "googleBusinessProfile.photo.deleted" as const;

export const GBP_REVIEW_REPLIED_EVENT_TYPE =
  "googleBusinessProfile.review.replied" as const;

export const GBP_REVIEW_REPLY_UPDATED_EVENT_TYPE =
  "googleBusinessProfile.review.replyUpdated" as const;

export type GbpReviewsUpdatedPayload = {
  appId: string;
  reviews: GbpReviewItem[];
  newReviews: GbpReviewItem[];
  reviewSummary: GbpReviewSummary;
  fetchedAt: string;
};

export type GbpPostsUpdatedPayload = {
  appId: string;
  posts: GbpPost[];
  photos: GbpMediaItem[];
  lastPostAt: string | null;
  photoCount: number;
  fetchedAt: string;
};

export type GbpPerformanceUpdatedPayload = {
  appId: string;
  performance: GbpPerformanceSnapshot;
  fetchedAt: string;
};

export type GbpListingUpdatedPayload = {
  appId: string;
  action?: "push" | "import" | "refresh";
  fields?: ListingField[];
  diff?: ListingDiffRow[];
};

export type GbpPostCreatedPayload = {
  appId: string;
  post: GbpPost;
};

export type GbpPostUpdatedPayload = {
  appId: string;
  post: GbpPost;
};

export type GbpSettingsUpdatedPayload = {
  appId: string;
  settings: {
    autoPushHours?: boolean;
    autoPushUrls?: boolean;
    autoPushDescription?: boolean;
  };
};

export type GbpPhotoCreatedPayload = {
  appId: string;
  photo: GbpMediaItem;
};

export type GbpPhotoDeletedPayload = {
  appId: string;
  name: string;
};

export type GbpReviewRepliedPayload = {
  appId: string;
  reviewId: string;
  comment: string;
  review?: GbpReviewItem;
};
