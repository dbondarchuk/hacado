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
  author: z.string(),
  rating: z.number(),
  comment: z.string(),
  createTime: z.string().optional(),
  updateTime: z.string().optional(),
  profilePhotoUrl: z.string().optional(),
  reply: z.string().optional(),
  permalink: z.string().optional(),
});

export type GbpReviewItem = z.infer<typeof gbpReviewItemSchema>;

export const gbpReviewSummarySchema = z.object({
  averageRating: z.number(),
  reviewCount: z.number(),
});

export type GbpReviewSummary = z.infer<typeof gbpReviewSummarySchema>;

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
  reviewSummary: gbpReviewSummarySchema.optional(),
  reviews: z.array(gbpReviewItemSchema).optional(),
  reviewsFetchedAt: z.string().optional(),
  reviewsUnavailableReason: z.string().optional(),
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

export type ListingDiffRow = {
  field: ListingField;
  hacado: string;
  google: string;
  same: boolean;
  blocked?: string;
};
