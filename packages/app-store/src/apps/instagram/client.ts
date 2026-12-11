import { getLoggerFactory } from "@hacado/logger";
import {
  ConnectedAppData,
  ConnectedAppError,
  ConnectedAppUpdateModel,
  ConnectedOauthAppTokens,
} from "@hacado/types/apps";
import { decrypt, encrypt } from "@hacado/utils/server";
import { createHash } from "crypto";
import {
  INSTAGRAM_APP_NAME,
  INSTAGRAM_FEED_CACHE_TTL_SECONDS,
  INSTAGRAM_FEED_LIMIT,
  INSTAGRAM_FEED_SCAN_LIMIT,
  INSTAGRAM_GRAPH_TIMEOUT_MS,
  INSTAGRAM_LIST_REFRESH_LOCK_SECONDS,
  INSTAGRAM_LIST_STALE_TTL_SECONDS,
  INSTAGRAM_MEDIA_FIELDS,
  INSTAGRAM_MEDIA_URL_CACHE_TTL_SECONDS,
} from "./const";
import {
  InstagramApiMedia,
  InstagramAppData,
  InstagramFlatMedia,
} from "./models";
import { InstagramAdminAllKeys } from "./translations/types";

export const INSTAGRAM_GRAPH_BASE = "https://graph.facebook.com";
export const INSTAGRAM_GRAPH_VERSION = "v22.0";
/** Facebook Login for Business / Instagram Unified Login authorize dialog. */
export const INSTAGRAM_OAUTH_AUTHORIZE_URL = `https://www.facebook.com/${INSTAGRAM_GRAPH_VERSION}/dialog/oauth`;

const CONNECTED_APPS_COLLECTION = "connected-apps";

export type InstagramListCacheParams = {
  mediaType: "both" | "photo" | "video";
  sort: "newest" | "oldest" | "mostLiked";
  carousel: "slides" | "cover";
  query?: string;
};

/** fetch() for Meta Graph calls; aborts after `INSTAGRAM_GRAPH_TIMEOUT_MS`. */
const graphFetch = (url: string | URL) =>
  fetch(url, { signal: AbortSignal.timeout(INSTAGRAM_GRAPH_TIMEOUT_MS) });

export function getInstagramOAuthCredentials(): {
  clientId: string;
  clientSecret: string;
  configId: string;
} {
  const clientId = process.env.INSTAGRAM_APP_CLIENT_ID?.trim();

  const clientSecret = process.env.INSTAGRAM_APP_CLIENT_SECRET?.trim();
  const configId = process.env.INSTAGRAM_APP_CONFIG_ID?.trim();
  if (!clientId || !clientSecret || !configId) {
    throw new ConnectedAppError(
      "app_instagram_admin.statusText.missing_oauth_config" satisfies InstagramAdminAllKeys,
    );
  }

  return { clientId, clientSecret, configId };
}

type TokenExchangeResponse = {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
  error?: { message?: string; type?: string; code?: number };
};

/** Meta may append `#_` or `#_=_` as a URL hash; strip any `#…` suffix from the code. */
function normalizeAuthorizationCode(code: string): string {
  return code.replace(/#.*$/, "").trim();
}

export async function exchangeAuthorizationCode(params: {
  code: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
}): Promise<ConnectedOauthAppTokens> {
  const logger = getLoggerFactory("InstagramOAuth")(
    "exchangeAuthorizationCode",
  );

  const url = new URL(
    `${INSTAGRAM_GRAPH_BASE}/${INSTAGRAM_GRAPH_VERSION}/oauth/access_token`,
  );

  // redirect_uri is required and must exactly match the authorize request.
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("client_secret", params.clientSecret);
  url.searchParams.set("code", normalizeAuthorizationCode(params.code));

  const response = await graphFetch(url);
  const json = (await response.json()) as TokenExchangeResponse & {
    error_message?: string;
    error?: { message?: string; error_user_msg?: string };
  };

  if (!response.ok || !json.access_token) {
    logger.error(
      {
        status: response.status,
        redirectUri: params.redirectUri,
        error: json.error ?? json.error_message ?? json,
      },
      "Token exchange failed",
    );

    throw new ConnectedAppError(
      "app_instagram_admin.statusText.token_exchange_failed" satisfies InstagramAdminAllKeys,
    );
  }

  const expiresOn =
    typeof json.expires_in === "number"
      ? new Date(Date.now() + json.expires_in * 1000)
      : null;

  return {
    accessToken: json.access_token,
    refreshToken: json.access_token,
    expiresOn,
  };
}

/**
 * Refresh an expiring Business Integration System User token.
 * Non-expiring configs leave expiresOn null and skip refresh.
 */
export async function refreshAccessToken(
  accessToken: string,
): Promise<ConnectedOauthAppTokens> {
  const logger = getLoggerFactory("InstagramOAuth")("refreshAccessToken");
  const { clientId, clientSecret } = getInstagramOAuthCredentials();
  const url = new URL(
    `${INSTAGRAM_GRAPH_BASE}/${INSTAGRAM_GRAPH_VERSION}/oauth/access_token`,
  );

  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("client_secret", clientSecret);
  url.searchParams.set("fb_exchange_token", accessToken);
  url.searchParams.set("set_token_expires_in_60_days", "true");

  const response = await graphFetch(url);
  const json = (await response.json()) as TokenExchangeResponse;
  if (!response.ok || !json.access_token) {
    logger.error({ json, status: response.status }, "Token refresh failed");
    throw new ConnectedAppError(
      "app_instagram_admin.statusText.token_refresh_failed" satisfies InstagramAdminAllKeys,
    );
  }

  const expiresOn =
    typeof json.expires_in === "number"
      ? new Date(Date.now() + json.expires_in * 1000)
      : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

  return {
    accessToken: json.access_token,
    refreshToken: json.access_token,
    expiresOn,
  };
}

export type InstagramConnectedAccount = {
  userId: string;
  username: string;
  clientBusinessId?: string;
};

export async function fetchConnectedInstagramAccount(
  accessToken: string,
): Promise<InstagramConnectedAccount> {
  const logger = getLoggerFactory("InstagramOAuth")(
    "fetchConnectedInstagramAccount",
  );

  const meUrl = new URL(
    `${INSTAGRAM_GRAPH_BASE}/${INSTAGRAM_GRAPH_VERSION}/me`,
  );

  meUrl.searchParams.set("fields", "client_business_id");
  meUrl.searchParams.set("access_token", accessToken);

  const meResponse = await graphFetch(meUrl);
  const meJson = (await meResponse.json()) as {
    client_business_id?: string;
    id?: string;
    error?: { message?: string };
  };

  if (!meResponse.ok) {
    logger.error({ meJson, status: meResponse.status }, "Failed to load /me");
    throw new ConnectedAppError(
      "app_instagram_admin.statusText.failed_to_get_profile" satisfies InstagramAdminAllKeys,
    );
  }

  const accountsUrl = new URL(
    `${INSTAGRAM_GRAPH_BASE}/${INSTAGRAM_GRAPH_VERSION}/me/assigned_instagram_accounts`,
  );

  accountsUrl.searchParams.set("fields", "id,username");
  accountsUrl.searchParams.set("access_token", accessToken);

  const accountsResponse = await graphFetch(accountsUrl);
  const accountsJson = (await accountsResponse.json()) as {
    data?: Array<{ id?: string; username?: string }>;
    error?: { message?: string };
  };

  const account = accountsJson.data?.find(
    (entry) => entry.id && entry.username,
  );

  if (!accountsResponse.ok || !account?.id || !account.username) {
    logger.error(
      { accountsJson, status: accountsResponse.status },
      "No assigned Instagram accounts",
    );

    throw new ConnectedAppError(
      "app_instagram_admin.statusText.failed_to_get_profile" satisfies InstagramAdminAllKeys,
    );
  }

  return {
    userId: account.id,
    username: account.username,
    clientBusinessId: meJson.client_business_id,
  };
}

export class InstagramApiClient {
  private readonly loggerFactory = getLoggerFactory("InstagramApiClient");

  public constructor(
    private readonly props: {
      organizationId: string;
      redis: {
        get(key: string): Promise<string | null>;
        set(key: string, value: string, ...args: any[]): Promise<unknown>;
      };
      update: (data: ConnectedAppUpdateModel) => Promise<void>;
    },
  ) {}

  private feedCacheKey(appId: string) {
    return `instagram:feed:${this.props.organizationId}:${appId}`;
  }

  private listCacheKey(
    appId: string,
    params: {
      mediaType: "both" | "photo" | "video";
      sort: "newest" | "oldest" | "mostLiked";
      carousel: "slides" | "cover";
      queryHash: string;
    },
  ) {
    return `instagram:list:${this.props.organizationId}:${appId}:${params.mediaType}:${params.sort}:${params.carousel}:${params.queryHash}`;
  }

  private mediaUrlCacheKey(appId: string, mediaId: string) {
    return `instagram:media-url:${this.props.organizationId}:${appId}:${mediaId}`;
  }

  private listParamsKey(appId: string, params: InstagramListCacheParams) {
    return this.listCacheKey(appId, {
      mediaType: params.mediaType,
      sort: params.sort,
      carousel: params.carousel,
      queryHash: hashCaptionQuery(params.query),
    });
  }

  /**
   * Filtered list for the given params. `stale` lists (older than the feed TTL,
   * shallow `partial` fills, or legacy bare arrays) are still returned so callers
   * can render them while refreshing in the background.
   */
  public async getCachedFlatList(
    appId: string,
    params: InstagramListCacheParams,
  ): Promise<{ items: InstagramFlatMedia[]; stale: boolean } | null> {
    const cached = await this.props.redis.get(
      this.listParamsKey(appId, params),
    );

    if (!cached) return null;

    try {
      const parsed = JSON.parse(cached) as
        | InstagramFlatMedia[]
        | {
            items?: InstagramFlatMedia[];
            fetchedAt?: number;
            partial?: boolean;
          };

      const entry = Array.isArray(parsed)
        ? { items: parsed, fetchedAt: 0, partial: false }
        : parsed;

      // Empty lists are treated as a miss so a poisoned/failed fill can recover.
      if (!Array.isArray(entry?.items) || entry.items.length === 0) return null;

      const age = Date.now() - (entry.fetchedAt ?? 0);
      const stale =
        !!entry.partial || age > INSTAGRAM_FEED_CACHE_TTL_SECONDS * 1000;

      return { items: entry.items, stale };
    } catch {
      return null;
    }
  }

  public async setCachedFlatList(
    appId: string,
    params: InstagramListCacheParams,
    items: InstagramFlatMedia[],
    options?: { partial?: boolean },
  ): Promise<void> {
    if (items.length === 0) return;

    await this.props.redis.set(
      this.listParamsKey(appId, params),
      JSON.stringify({
        items,
        fetchedAt: Date.now(),
        partial: !!options?.partial,
      }),
      "EX",
      INSTAGRAM_LIST_STALE_TTL_SECONDS,
    );
  }

  /** Returns true when this caller owns the background refresh for the params. */
  public async acquireListRefreshLock(
    appId: string,
    params: InstagramListCacheParams,
  ): Promise<boolean> {
    const lockKey = this.listParamsKey(appId, params).replace(
      "instagram:list:",
      "instagram:list-refresh:",
    );

    const result = await this.props.redis.set(
      lockKey,
      "1",
      "EX",
      INSTAGRAM_LIST_REFRESH_LOCK_SECONDS,
      "NX",
    );

    return result === "OK";
  }

  private parseFeedCache(raw: string): {
    items: InstagramApiMedia[];
    nextUrl: string | null | undefined;
  } | null {
    try {
      const parsed = JSON.parse(raw) as unknown;

      if (Array.isArray(parsed)) {
        return { items: parsed as InstagramApiMedia[], nextUrl: undefined };
      }

      if (
        parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as { items?: unknown }).items)
      ) {
        const payload = parsed as {
          items: InstagramApiMedia[];
          nextUrl?: string | null;
        };

        return {
          items: payload.items,
          nextUrl: payload.nextUrl,
        };
      }
    } catch {
      // ignore
    }

    return null;
  }

  public async getAccessToken(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
  ): Promise<string> {
    const logger = this.loggerFactory("getAccessToken");
    const token = appData.token;
    if (!token?.accessToken) {
      throw new ConnectedAppError(
        "app_instagram_admin.statusText.missing_token" satisfies InstagramAdminAllKeys,
      );
    }

    const accessToken = decrypt(token.accessToken);
    const expiresOn = token.expiresOn ? new Date(token.expiresOn) : null;

    // Non-expiring Business Integration System User tokens have no expiresOn.
    if (!expiresOn) {
      return accessToken;
    }

    const skewMs = 24 * 60 * 60 * 1000;
    if (expiresOn.getTime() - Date.now() > skewMs) {
      return accessToken;
    }

    logger.info({ appId: appData._id }, "Refreshing Instagram access token");
    const refreshed = await refreshAccessToken(accessToken);
    const encrypted = {
      accessToken: encrypt(refreshed.accessToken),
      refreshToken: encrypt(refreshed.refreshToken),
      expiresOn: refreshed.expiresOn,
    } satisfies ConnectedOauthAppTokens;

    appData.token = encrypted;
    await this.props.update({ token: encrypted });

    return refreshed.accessToken;
  }

  private requireInstagramUserId(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
  ): string {
    const userId = appData.data?.userId;
    if (!userId) {
      throw new ConnectedAppError(
        "app_instagram_admin.statusText.failed_to_get_profile" satisfies InstagramAdminAllKeys,
      );
    }

    return userId;
  }

  public async listMedia(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    options?: { maxPosts?: number },
  ): Promise<InstagramApiMedia[]> {
    const logger = this.loggerFactory("listMedia");
    const maxPosts = Math.min(
      Math.max(1, options?.maxPosts ?? INSTAGRAM_FEED_LIMIT),
      INSTAGRAM_FEED_SCAN_LIMIT,
    );

    const cacheKey = this.feedCacheKey(appData._id);
    const cachedRaw = await this.props.redis.get(cacheKey);
    const cached = cachedRaw ? this.parseFeedCache(cachedRaw) : null;

    // Never treat an empty feed cache as authoritative (soft API failures used to
    // poison Redis with `{ items: [], nextUrl: null }` for the full TTL).
    if (
      cached &&
      cached.items.length > 0 &&
      (cached.items.length >= maxPosts || cached.nextUrl === null)
    ) {
      return cached.items.slice(0, maxPosts);
    }

    const accessToken = await this.getAccessToken(appData);
    const igUserId = this.requireInstagramUserId(appData);
    const buildInitialUrl = () => {
      const url = new URL(
        `${INSTAGRAM_GRAPH_BASE}/${INSTAGRAM_GRAPH_VERSION}/${igUserId}/media`,
      );

      url.searchParams.set("fields", INSTAGRAM_MEDIA_FIELDS);
      url.searchParams.set("limit", "50");
      url.searchParams.set("access_token", accessToken);
      return url.toString();
    };

    // Resume from a stored cursor when we already have a prefix; otherwise start over.
    // Paging URLs embed an access token — if resume fails, fall back to a fresh fetch.
    const canResume =
      !!cached &&
      cached.items.length > 0 &&
      typeof cached.nextUrl === "string" &&
      cached.nextUrl.length > 0;

    let items: InstagramApiMedia[] = canResume ? [...cached!.items] : [];
    let nextUrl: string | null = canResume
      ? (cached!.nextUrl as string)
      : buildInitialUrl();

    let resumed = canResume;

    while (nextUrl && items.length < maxPosts) {
      const response = await graphFetch(nextUrl);
      const json = (await response.json()) as {
        data?: InstagramApiMedia[];
        paging?: { next?: string };
        error?: { message?: string };
      };

      if (!response.ok || json.error) {
        if (resumed && items.length > 0) {
          logger.warn(
            { json, status: response.status },
            "Instagram feed resume failed; refetching from start",
          );

          items = [];
          nextUrl = buildInitialUrl();
          resumed = false;
          continue;
        }

        logger.error({ json, status: response.status }, "Failed to list media");
        throw new ConnectedAppError(
          "app_instagram_admin.statusText.failed_to_list_media" satisfies InstagramAdminAllKeys,
        );
      }

      items.push(...(json.data ?? []));
      nextUrl = json.paging?.next ?? null;
    }

    const trimmed = items.slice(0, INSTAGRAM_FEED_SCAN_LIMIT);

    if (trimmed.length > 0) {
      await this.props.redis.set(
        cacheKey,
        JSON.stringify({
          items: trimmed,
          nextUrl,
        }),
        "EX",
        INSTAGRAM_FEED_CACHE_TTL_SECONDS,
      );
    }

    return trimmed.slice(0, maxPosts);
  }

  public async resolveMediaUrl(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    mediaId: string,
  ): Promise<{ url: string; mimeType: string; posterUrl?: string } | null> {
    const cacheKey = this.mediaUrlCacheKey(appData._id, mediaId);
    const cached = await this.props.redis.get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached) as {
          url: string;
          mimeType: string;
          posterUrl?: string;
        };
      } catch {
        // ignore
      }
    }

    const accessToken = await this.getAccessToken(appData);
    const url = new URL(
      `${INSTAGRAM_GRAPH_BASE}/${INSTAGRAM_GRAPH_VERSION}/${mediaId}`,
    );

    url.searchParams.set("fields", "id,media_type,media_url,thumbnail_url");
    url.searchParams.set("access_token", accessToken);

    const response = await graphFetch(url);
    const json = (await response.json()) as {
      media_type?: string;
      media_url?: string;
      thumbnail_url?: string;
      error?: { message?: string };
    };

    if (!response.ok || !json.media_url) {
      return null;
    }

    const result = {
      url: json.media_url,
      mimeType: json.media_type === "VIDEO" ? "video/mp4" : "image/jpeg",
      posterUrl: json.thumbnail_url,
    };

    await this.props.redis.set(
      cacheKey,
      JSON.stringify(result),
      "EX",
      INSTAGRAM_MEDIA_URL_CACHE_TTL_SECONDS,
    );

    return result;
  }
}

export function flattenInstagramMedia(
  posts: InstagramApiMedia[],
  carouselMode: "slides" | "cover" = "slides",
): InstagramFlatMedia[] {
  const flat: InstagramFlatMedia[] = [];

  for (const post of posts) {
    const caption = post.caption ?? "";
    const likes =
      typeof post.like_count === "number" ? post.like_count : undefined;

    if (post.media_type === "CAROUSEL_ALBUM") {
      const children = post.children?.data ?? [];
      if (carouselMode === "cover") {
        const cover = children[0];
        if (!cover?.media_url) continue;

        flat.push({
          id: cover.id,
          parentId: post.id,
          type: cover.media_type === "VIDEO" ? "video" : "photo",
          mediaUrl: cover.media_url,
          posterUrl: cover.thumbnail_url,
          caption,
          permalink: post.permalink,
          timestamp: post.timestamp,
          likes,
          slideIndex: 0,
        });

        continue;
      }

      children.forEach((child, index) => {
        if (!child.media_url) return;

        flat.push({
          id: child.id,
          parentId: post.id,
          type: child.media_type === "VIDEO" ? "video" : "photo",
          mediaUrl: child.media_url,
          posterUrl: child.thumbnail_url,
          caption,
          permalink: post.permalink,
          timestamp: post.timestamp,
          likes,
          slideIndex: index,
          isCarouselSlide: true,
        });
      });

      continue;
    }

    if (!post.media_url) continue;

    flat.push({
      id: post.id,
      parentId: post.id,
      type: post.media_type === "VIDEO" ? "video" : "photo",
      mediaUrl: post.media_url,
      posterUrl: post.thumbnail_url,
      caption,
      permalink: post.permalink,
      timestamp: post.timestamp,
      likes,
      slideIndex: 0,
    });
  }

  return flat;
}

/** Redis key segment for caption filter: `-` when empty, else short sha256. */
export function hashCaptionQuery(query?: string): string {
  const trimmed = query?.trim() ?? "";
  if (!trimmed) return "-";

  return createHash("sha256").update(trimmed).digest("hex").slice(0, 12);
}

/** First non-empty line of a caption, trimmed; empty string when none. */
export function firstCaptionLine(caption: string): string {
  for (const line of caption.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed) return trimmed;
  }

  return "";
}

export function matchesCaptionQuery(caption: string, query?: string): boolean {
  if (!query?.trim()) return true;

  const normalizedCaption = caption.toLowerCase();
  const trimmed = query.trim();

  if (trimmed.startsWith("#")) {
    const tag = trimmed.slice(1).toLowerCase();
    if (!tag) return true;

    const regex = new RegExp(`(^|[^\\w])#${escapeRegex(tag)}(?![\\w])`, "i");
    return regex.test(caption);
  }

  return normalizedCaption.includes(trimmed.toLowerCase());
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function stableMediaPath(appId: string, mediaId: string): string {
  return `/api/apps/${appId}/media/${mediaId}`;
}

export function stablePosterPath(appId: string, mediaId: string): string {
  return `/api/apps/${appId}/media/${mediaId}/poster`;
}

export { CONNECTED_APPS_COLLECTION, INSTAGRAM_APP_NAME };
