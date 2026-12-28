export const GOOGLE_BUSINESS_PROFILE_APP_NAME = "google-business-profile";

export const GBP_REVIEWS_REFRESH_JOB_TYPE =
  "google-business-profile.refresh_reviews";

export const GBP_REVIEWS_REFRESH_INTERVAL_SECONDS = 30 * 60;
export const GBP_REVIEWS_CACHE_TTL_SECONDS = 5 * 60;
export const GBP_SPECIAL_HOURS_LOOKAHEAD_DAYS = 365;
export const GBP_DESCRIPTION_MAX_LENGTH = 750;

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
