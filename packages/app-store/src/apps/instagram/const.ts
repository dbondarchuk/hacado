export const INSTAGRAM_APP_NAME = "instagram";

export const INSTAGRAM_MEDIA_FIELDS =
  "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,children{id,media_type,media_url,thumbnail_url}";

export const INSTAGRAM_FEED_CACHE_TTL_SECONDS = 5 * 60;
export const INSTAGRAM_MEDIA_URL_CACHE_TTL_SECONDS = 30 * 60;
/**
 * How long a filtered gallery list stays usable as a stale fallback. Lists older
 * than `INSTAGRAM_FEED_CACHE_TTL_SECONDS` are served immediately and refreshed
 * in the background, so pages never wait on Meta after the first fill.
 */
export const INSTAGRAM_LIST_STALE_TTL_SECONDS = 24 * 60 * 60;
export const INSTAGRAM_LIST_REFRESH_LOCK_SECONDS = 60;
/** Per-request timeout for Meta Graph API calls. */
export const INSTAGRAM_GRAPH_TIMEOUT_MS = 8_000;
/** Default posts kept for unfiltered gallery / picker views. */
export const INSTAGRAM_FEED_LIMIT = 100;
/**
 * Max posts to scan when filtering by media type or caption so reel-heavy
 * accounts can still surface enough photos (Instagram has no server-side type filter).
 */
export const INSTAGRAM_FEED_SCAN_LIMIT = 500;
export const INSTAGRAM_TOKEN_REFRESH_JOB_TYPE = "instagram.refresh_token";
export const INSTAGRAM_TOKEN_REFRESH_INTERVAL_SECONDS = 7 * 24 * 60 * 60;
