export const GOOGLE_BUSINESS_PROFILE_APP_NAME = "google-business-profile";
export const GBP_ALL_ACCOUNTS_PARENT = "accounts/-";

export const GBP_REVIEWS_REFRESH_JOB_TYPE =
  "google-business-profile.refresh_reviews";

export const GBP_REVIEWS_REFRESH_INTERVAL_SECONDS = 30 * 60;
export const GBP_REVIEWS_CACHE_TTL_SECONDS = 5 * 60;
export const GBP_PERFORMANCE_CACHE_TTL_SECONDS = 6 * 60 * 60;
export const GBP_CATEGORIES_CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;
export const GBP_CATEGORIES_MAX = 10_000;
export const GBP_PERFORMANCE_LOOKBACK_DAYS = 30;
export const GBP_PERFORMANCE_KEYWORD_MONTHS = 3;
export const GBP_PERFORMANCE_KEYWORD_LIMIT = 20;
export const GBP_SPECIAL_HOURS_LOOKAHEAD_DAYS = 365;
export const GBP_DESCRIPTION_MAX_LENGTH = 750;
export const GBP_STALE_POST_DAYS = 7;
export const GBP_UNANSWERED_REVIEW_INSIGHT_LIMIT = 3;
export const GBP_PERFORMANCE_DROP_RATIO = 0.8;
export const GBP_PERFORMANCE_DROP_IMPRESSION_FLOOR = 20;

export const GBP_LOCATION_READ_MASK = [
  "name",
  "title",
  "phoneNumbers",
  "storefrontAddress",
  "websiteUri",
  "regularHours",
  "specialHours",
  "categories",
  "profile",
  "metadata",
].join(",");
