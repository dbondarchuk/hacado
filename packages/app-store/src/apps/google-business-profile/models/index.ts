import { aiInstructionSchema } from "@hacado/types/ai";
import { zNonEmptyString } from "@hacado/types/utils";
import * as z from "zod";

export const gbpCategorySchema = z.object({
  name: z.string(),
  displayName: z.string().optional(),
});

export type GbpCategory = z.infer<typeof gbpCategorySchema>;

export const gbpLocationListItemSchema = z.object({
  accountName: zNonEmptyString(),
  locationName: zNonEmptyString(),
  title: z.string(),
  address: z.string().optional(),
});

export type GbpLocationListItem = z.infer<typeof gbpLocationListItemSchema>;

export const gbpReviewItemSchema = z.object({
  id: z.string(),
  reviewId: z.string().optional(),
  author: z.string(),
  rating: z.number(),
  comment: z.string(),
  createTime: z.string().optional(),
  updateTime: z.string().optional(),
  profilePhotoUrl: z.string().optional(),
  photoUrls: z.array(z.string()).optional(),
  reply: z.string().optional(),
  permalink: z.string().optional(),
});

export type GbpReviewItem = z.infer<typeof gbpReviewItemSchema>;

export const gbpReviewSummarySchema = z.object({
  averageRating: z.number(),
  reviewCount: z.number(),
});

export type GbpReviewSummary = z.infer<typeof gbpReviewSummarySchema>;

export const gbpPerformanceTotalsSchema = z.object({
  impressions: z.number(),
  impressionsSearch: z.number(),
  impressionsMaps: z.number(),
  websiteClicks: z.number(),
  callClicks: z.number(),
  directionRequests: z.number(),
  messagingClicks: z.number(),
  bookings: z.number(),
  foodMenuClicks: z.number(),
});

export type GbpPerformanceTotals = z.infer<typeof gbpPerformanceTotalsSchema>;

export const gbpPerformanceDaySchema = gbpPerformanceTotalsSchema.extend({
  date: z.string(),
});

export type GbpPerformanceDay = z.infer<typeof gbpPerformanceDaySchema>;

export const gbpSearchKeywordSchema = z.object({
  keyword: z.string(),
  value: z.number().optional(),
  threshold: z.number().optional(),
});

export type GbpSearchKeyword = z.infer<typeof gbpSearchKeywordSchema>;

export const gbpPerformanceSnapshotSchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  totals: gbpPerformanceTotalsSchema,
  daily: z.array(gbpPerformanceDaySchema),
  keywords: z.array(gbpSearchKeywordSchema),
  keywordsStart: z.string().optional(),
  keywordsEnd: z.string().optional(),
});

export type GbpPerformanceSnapshot = z.infer<
  typeof gbpPerformanceSnapshotSchema
>;

export type GbpPerformanceReport = GbpPerformanceSnapshot & {
  available: boolean;
  reason?: string;
  days: 7 | 30;
  fetchedAt?: string;
};

export const googleBusinessProfileConfigurationSchema = z.object({
  accountName: z.string().optional(),
  locationName: z.string().optional(),
  title: z.string().optional(),
  primaryCategory: gbpCategorySchema.optional(),
  additionalCategories: z.array(gbpCategorySchema).optional(),
  autoPushHours: z.boolean().optional(),
  autoPushUrls: z.boolean().optional(),
  autoPushDescription: z.boolean().optional(),
  mapsUri: z.string().optional(),
  placeId: z.string().optional(),
  locationMetadataCheckedAt: z.string().optional(),
  reviewSummary: gbpReviewSummarySchema.optional(),
  reviews: z.array(gbpReviewItemSchema).optional(),
  reviewsFetchedAt: z.string().optional(),
  reviewsUnavailableReason: z.string().optional(),
  performance: gbpPerformanceSnapshotSchema.optional(),
  performanceFetchedAt: z.string().optional(),
  performanceUnavailableReason: z.string().optional(),
  lastPostAt: z.string().nullable().optional(),
  lastPostsFetchedAt: z.string().optional(),
  lastPostsUnavailableReason: z.string().optional(),
  photoCount: z.number().optional(),
});

export type GoogleBusinessProfileConfiguration = z.infer<
  typeof googleBusinessProfileConfigurationSchema
>;

export const setLocationRequestSchema = z.object({
  location: gbpLocationListItemSchema,
});

export const setCategoriesRequestSchema = z.object({
  primaryCategory: gbpCategorySchema,
  additionalCategories: z.array(gbpCategorySchema).optional(),
});

export const listingFieldSchema = z.enum([
  "name",
  "phone",
  "address",
  "description",
  "website",
  "appointmentUrl",
  "categories",
  "regularHours",
  "specialHours",
]);

export type ListingField = z.infer<typeof listingFieldSchema>;

export const listingActionRequestSchema = z.object({
  fields: z.array(listingFieldSchema).min(1),
  confirmPrimary: z.boolean().optional(),
});

export const settingsRequestSchema = z.object({
  autoPushHours: z.boolean().optional(),
  autoPushUrls: z.boolean().optional(),
  autoPushDescription: z.boolean().optional(),
});

export const gbpMediaCategorySchema = z.enum([
  "COVER",
  "PROFILE",
  "EXTERIOR",
  "INTERIOR",
  "PRODUCT",
  "AT_WORK",
  "FOOD_AND_DRINK",
  "MENU",
  "COMMON_AREA",
  "ROOMS",
  "TEAMS",
  "ADDITIONAL",
]);

export type GbpMediaCategory = z.infer<typeof gbpMediaCategorySchema>;

export const gbpMediaItemSchema = z.object({
  name: z.string(),
  mediaFormat: z.string().optional(),
  category: z.string().optional(),
  googleUrl: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  description: z.string().optional(),
  createTime: z.string().optional(),
});

export type GbpMediaItem = z.infer<typeof gbpMediaItemSchema>;

export type GbpListPage<T> = {
  items: T[];
  nextPageToken?: string;
};

export function parseGbpListPage<T>(page: unknown): GbpListPage<T> {
  if (Array.isArray(page)) {
    return { items: page };
  }

  if (!page || typeof page !== "object") {
    return { items: [] };
  }

  const record = page as { items?: unknown; nextPageToken?: unknown };
  const items = Array.isArray(record.items) ? (record.items as T[]) : [];
  const nextPageToken =
    typeof record.nextPageToken === "string" && record.nextPageToken
      ? record.nextPageToken
      : undefined;

  return { items, nextPageToken };
}

export const addMediaRequestSchema = z
  .object({
    assetPath: z.string().optional(),
    assetId: z.string().optional(),
    filename: z.string().optional(),
    category: gbpMediaCategorySchema.default("ADDITIONAL"),
    description: z.string().max(1000).optional(),
  })
  .refine(
    (value) => Boolean(value.assetPath || value.assetId || value.filename),
    { message: "A public asset is required" },
  );

export const deleteMediaRequestSchema = z.object({
  name: z.string().min(1),
});

export const gbpPostTopicSchema = z.enum(["STANDARD", "EVENT", "OFFER"]);

export type GbpPostTopic = z.infer<typeof gbpPostTopicSchema>;

export const GBP_POST_CTA_ACTIONS = [
  "BOOK",
  "ORDER",
  "SHOP",
  "LEARN_MORE",
  "SIGN_UP",
  "CALL",
] as const;

export const gbpPostCtaActionSchema = z.enum(GBP_POST_CTA_ACTIONS);

export type GbpPostCtaAction = (typeof GBP_POST_CTA_ACTIONS)[number];

export const gbpPostCallToActionSchema = z.object({
  actionType: gbpPostCtaActionSchema,
  url: z.string().optional(),
});

export const gbpPostSchema = z.object({
  name: z.string(),
  summary: z.string().optional(),
  topicType: z.string().optional(),
  state: z.string().optional(),
  searchUrl: z.string().optional(),
  createTime: z.string().optional(),
  updateTime: z.string().optional(),
  mediaUrl: z.string().optional(),
  callToAction: gbpPostCallToActionSchema.optional(),
  eventTitle: z.string().optional(),
});

export type GbpPost = z.infer<typeof gbpPostSchema>;

export const GBP_POST_SUMMARY_MAX = 1500;

export const createPostRequestSchema = z.object({
  summary: z.string().min(1).max(GBP_POST_SUMMARY_MAX),
  topicType: gbpPostTopicSchema.default("STANDARD"),
  languageCode: z.string().optional(),
  callToAction: gbpPostCallToActionSchema.optional(),
  assetPath: z.string().optional(),
  assetId: z.string().optional(),
  filename: z.string().optional(),
  eventTitle: z.string().optional(),
  eventStartDate: z.string().optional(),
  eventEndDate: z.string().optional(),
});

export const updatePostRequestSchema = z.object({
  name: z.string().min(1),
  summary: z.string().min(1).max(GBP_POST_SUMMARY_MAX),
  callToAction: gbpPostCallToActionSchema.optional(),
  assetPath: z.string().optional(),
  assetId: z.string().optional(),
  filename: z.string().optional(),
  clearMedia: z.boolean().optional(),
});

export const deletePostRequestSchema = z.object({
  name: z.string().min(1),
});

export const GBP_REVIEW_REPLY_MAX = 4096;

export const replyReviewRequestSchema = z.object({
  reviewId: z.string().min(1),
  comment: z.string().min(1).max(GBP_REVIEW_REPLY_MAX),
});

export const deleteReviewReplyRequestSchema = z.object({
  reviewId: z.string().min(1),
});

export const gbpPostAiGenerateRequestSchema = z.object({
  actionId: z.string().min(1),
  instruction: aiInstructionSchema.optional(),
  summary: z.string().max(GBP_POST_SUMMARY_MAX).optional(),
  topicType: gbpPostTopicSchema.optional(),
  ctaUrl: z.string().optional(),
  ctaActionType: gbpPostCtaActionSchema.optional(),
  assetPath: z.string().optional(),
  eventTitle: z.string().optional(),
  eventStartDate: z.string().optional(),
  eventEndDate: z.string().optional(),
  reviewId: z.string().optional(),
  author: z.string().optional(),
  rating: z.number().optional(),
  reviewComment: z.string().optional(),
  reply: z.string().max(GBP_REVIEW_REPLY_MAX).optional(),
});

export type ListingDiffRow = {
  field: ListingField;
  hacado: string;
  google: string;
  same: boolean;
  blocked?: string;
};
