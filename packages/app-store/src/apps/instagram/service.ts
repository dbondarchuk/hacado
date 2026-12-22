import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import type {
  ApiRequest,
  ApiResponse,
  AssetCatalogSearchInput,
  AssetProviderDescribe,
  AssetProviderItem,
  AssetProviderSearchResult,
  AssetResolveResult,
  ConnectedAppData,
  ConnectedAppResponse,
  ConnectedOauthAppTokens,
  IAssetCatalog,
  IConnectedAppProps,
  IOAuthConnectedApp,
  IScheduled,
} from "@hacado/types/apps";
import { ConnectedAppError } from "@hacado/types/apps";
import type { AppJobRequest } from "@hacado/types/jobs";
import { decrypt, encrypt } from "@hacado/utils/server";
import { getAdminUrl } from "@hacado/utils/website";
import {
  exchangeAuthorizationCode,
  fetchConnectedInstagramAccount,
  firstCaptionLine,
  flattenInstagramMedia,
  getInstagramOAuthCredentials,
  INSTAGRAM_OAUTH_AUTHORIZE_URL,
  InstagramApiClient,
  InstagramListCacheParams,
  matchesCaptionQuery,
  refreshAccessToken,
  stableMediaPath,
  stablePosterPath,
} from "./client";
import {
  INSTAGRAM_APP_NAME,
  INSTAGRAM_FEED_LIMIT,
  INSTAGRAM_FEED_SCAN_LIMIT,
  INSTAGRAM_TOKEN_REFRESH_INTERVAL_SECONDS,
  INSTAGRAM_TOKEN_REFRESH_JOB_TYPE,
} from "./const";
import {
  InstagramApiMedia,
  InstagramAppData,
  InstagramFlatMedia,
  InstagramVideoDisplay,
} from "./models";
import { InstagramAdminAllKeys } from "./translations/types";

export type InstagramMediaListQuery = {
  query?: string;
  mediaType?: "photo" | "video" | "both";
  sort?: "newest" | "oldest" | "mostLiked";
  take?: number;
  carousel?: "slides" | "cover";
  videoDisplay?: InstagramVideoDisplay;
};

/** Asset ID suffix for the cover image of a video, so it differs from the video's own asset ID. */
const VIDEO_COVER_ID_SUFFIX = ":cover";

/** Presentation only, applied after the list cache. Videos without a thumbnail have no cover to show. */
function videosAsPosters(items: InstagramFlatMedia[]): InstagramFlatMedia[] {
  return items.flatMap((item) => {
    if (item.type !== "video") return [item];
    if (!item.posterUrl) return [];

    return [{ ...item, type: "photo" as const, fromVideo: true }];
  });
}

export class InstagramConnectedApp
  implements IOAuthConnectedApp, IAssetCatalog, IScheduled
{
  protected readonly loggerFactory: LoggerFactory;
  private readonly client: InstagramApiClient;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "InstagramConnectedApp",
      props.organizationId,
    );

    this.client = new InstagramApiClient({
      organizationId: props.organizationId,
      redis: props.services.redisClient,
      update: (data) => this.props.update(data),
    });
  }

  public async getLoginUrl(appId: string): Promise<string> {
    const logger = this.loggerFactory("getLoginUrl");
    const { clientId, configId } = getInstagramOAuthCredentials();
    const redirectUri = `${getAdminUrl()}/apps/oauth/${INSTAGRAM_APP_NAME}/redirect`;
    const url = new URL(INSTAGRAM_OAUTH_AUTHORIZE_URL);
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("config_id", configId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("state", appId);
    url.searchParams.set("display", "popup");
    url.searchParams.set("prompt", "login");
    logger.debug({ appId }, "Generated Instagram Unified Login URL");
    return url.toString();
  }

  public async processRedirect(
    request: ApiRequest,
  ): Promise<ConnectedAppResponse> {
    const logger = this.loggerFactory("processRedirect");
    const url = new URL(request.url);
    const appId = url.searchParams.get("state") as string;
    const code = url.searchParams.get("code") as string;
    const error = url.searchParams.get("error");

    if (error) {
      logger.error({ appId, error }, "Instagram OAuth error");
      return {
        appId,
        error:
          "app_instagram_admin.statusText.app_was_not_authorized_properly" satisfies InstagramAdminAllKeys,
      };
    }

    if (!appId) {
      throw new ConnectedAppError(
        "app_instagram_admin.statusText.redirect_request_does_not_contain_app_id" satisfies InstagramAdminAllKeys,
      );
    }

    if (!code) {
      throw new ConnectedAppError(
        "app_instagram_admin.statusText.redirect_request_does_not_contain_authorization_code" satisfies InstagramAdminAllKeys,
      );
    }

    try {
      const { clientId, clientSecret } = getInstagramOAuthCredentials();
      const redirectUri = `${getAdminUrl()}/apps/oauth/${INSTAGRAM_APP_NAME}/redirect`;
      const tokens = await exchangeAuthorizationCode({
        code,
        redirectUri,
        clientId,
        clientSecret,
      });

      const account = await fetchConnectedInstagramAccount(tokens.accessToken);

      return {
        appId,
        account: { username: account.username },
        token: {
          accessToken: encrypt(tokens.accessToken),
          refreshToken: encrypt(tokens.refreshToken),
          expiresOn: tokens.expiresOn,
        } satisfies ConnectedOauthAppTokens,
        data: {
          userId: account.userId,
          username: account.username,
          clientBusinessId: account.clientBusinessId,
        } satisfies InstagramAppData,
      };
    } catch (err) {
      logger.error({ appId, err }, "Instagram OAuth redirect failed");
      if (err instanceof ConnectedAppError) {
        return { appId, error: err.key };
      }

      return {
        appId,
        error:
          "app_instagram_admin.statusText.app_was_not_authorized_properly" satisfies InstagramAdminAllKeys,
      };
    }
  }

  public async afterOAuthConnected(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
  ): Promise<void> {
    const logger = this.loggerFactory("afterOAuthConnected");
    try {
      await this.props.services.jobService.scheduleRepeatableJob(
        {
          type: "app",
          appId: appData._id,
          payload: { type: INSTAGRAM_TOKEN_REFRESH_JOB_TYPE },
        },
        {
          id: `instagram-token-refresh:${appData._id}`,
          every: INSTAGRAM_TOKEN_REFRESH_INTERVAL_SECONDS * 1000,
        },
      );

      logger.info({ appId: appData._id }, "Scheduled Instagram token refresh");
    } catch (error) {
      logger.error(
        { appId: appData._id, error },
        "Failed to schedule Instagram token refresh",
      );
    }
  }

  public async processJob(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    jobData: AppJobRequest<{ type?: string }>,
  ): Promise<void> {
    const logger = this.loggerFactory("processJob");
    if (jobData.type !== "app") {
      return;
    }

    if (jobData.payload?.type !== INSTAGRAM_TOKEN_REFRESH_JOB_TYPE) {
      return;
    }

    if (!appData.token?.accessToken) return;

    // Non-expiring Unified Login tokens have no expiresOn; nothing to refresh.
    if (!appData.token.expiresOn) {
      logger.debug(
        { appId: appData._id },
        "Skipping Instagram token refresh; token does not expire",
      );

      return;
    }

    try {
      const accessToken = decrypt(appData.token.accessToken);
      const refreshed = await refreshAccessToken(accessToken);
      await this.props.update({
        token: {
          accessToken: encrypt(refreshed.accessToken),
          refreshToken: encrypt(refreshed.refreshToken),
          expiresOn: refreshed.expiresOn,
        },
      });

      logger.info({ appId: appData._id }, "Refreshed Instagram token");
    } catch (error) {
      logger.error({ appId: appData._id, error }, "Token refresh job failed");
    }
  }

  public async describeAssets(
    appData: ConnectedAppData<InstagramAppData>,
  ): Promise<Omit<AssetProviderDescribe, "id">> {
    const username =
      appData.data?.username ||
      (appData.account && "username" in appData.account
        ? appData.account.username
        : undefined);

    return {
      label: username ? `@${username}` : "Instagram",
      mediaTypes: ["photo", "video"],
      trackSelection: false,
    };
  }

  public async searchAssets(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    input: AssetCatalogSearchInput,
  ): Promise<AssetProviderSearchResult> {
    const page = Math.max(1, input.page ?? 1);
    const perPage = Math.min(80, Math.max(1, input.perPage ?? 24));
    const photosOnly = input.mediaType === "photo";
    const items = await this.listFlatMedia(appData, {
      query: input.query,
      mediaType: photosOnly ? "both" : input.mediaType,
      sort: "newest",
      carousel: "slides",
      videoDisplay: photosOnly ? "poster" : "video",
    });

    const start = (page - 1) * perPage;
    const pageItems = items.slice(start, start + perPage);

    return {
      page,
      total: items.length,
      items: pageItems.map((item) =>
        this.toAssetProviderItem(appData._id, item),
      ),
    };
  }

  public async resolveAsset(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    assetId: string,
  ): Promise<AssetResolveResult | null> {
    if (!assetId.endsWith(VIDEO_COVER_ID_SUFFIX)) {
      return this.client.resolveMediaUrl(appData, assetId);
    }

    const mediaId = assetId.slice(0, -VIDEO_COVER_ID_SUFFIX.length);
    const resolved = await this.client.resolveMediaUrl(appData, mediaId);
    if (!resolved?.posterUrl) return null;

    return { url: resolved.posterUrl, mimeType: "image/jpeg" };
  }

  public async listMedia(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    data: any,
  ): Promise<any> {
    const items = await this.listFlatMedia(appData, {
      query: data.query,
      mediaType: data.mediaType ?? "both",
      sort: data.sort ?? "newest",
      take: data.take ?? 10,
      carousel: data.carousel ?? "slides",
      videoDisplay: data.videoDisplay === "poster" ? "poster" : "video",
    });

    return {
      items: items.map((item) => this.toBlockItem(appData._id, item)),
    };
  }

  public getRequiredPermissionForAdminCall() {
    return { resource: "app", action: "useCompany" } as const;
  }

  public async processAdminCall(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    slug: string[],
    request: Request,
  ) {
    if (slug.length !== 1 || slug[0] !== "media" || request.method !== "GET") {
      return undefined;
    }

    const query = new URL(request.url).searchParams;
    const take = query.get("take");
    return Response.json(
      await this.listMedia(appData, {
        query: query.get("query") ?? undefined,
        mediaType: query.get("mediaType") ?? undefined,
        sort: query.get("sort") ?? undefined,
        take:
          take !== null && Number.isFinite(Number(take))
            ? Number(take)
            : undefined,
        carousel: query.get("carousel") ?? undefined,
        videoDisplay: query.get("videoDisplay") ?? undefined,
      }),
    );
  }

  public async processAppCall(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    slug: string[],
    request: ApiRequest,
  ): Promise<ApiResponse | undefined> {
    const logger = this.loggerFactory("processAppCall");
    if (slug[0] !== "media" || !slug[1]) {
      return undefined;
    }

    if (request.method !== "GET") {
      return Response.json({ error: "method_not_allowed" }, { status: 405 });
    }

    const mediaId = slug[1];
    const wantPoster = slug[2] === "poster";
    const resolved = await this.client.resolveMediaUrl(appData, mediaId);
    if (!resolved) {
      logger.warn({ mediaId }, "Instagram media not found");
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const target =
      wantPoster && resolved.posterUrl ? resolved.posterUrl : resolved.url;

    return Response.redirect(target, 302);
  }

  private async listFlatMedia(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    query: InstagramMediaListQuery,
  ): Promise<InstagramFlatMedia[]> {
    const take =
      typeof query.take === "number"
        ? Math.max(1, Math.min(20, query.take))
        : undefined;

    const listCacheParams: InstagramListCacheParams = {
      mediaType: query.mediaType ?? "both",
      sort: query.sort ?? "newest",
      carousel: query.carousel ?? "slides",
      query: query.query,
    };

    const sliceToTake = (items: InstagramFlatMedia[]) => {
      const displayed =
        query.videoDisplay === "poster" ? videosAsPosters(items) : items;

      return typeof take === "number" ? displayed.slice(0, take) : displayed;
    };

    const cached = await this.client.getCachedFlatList(
      appData._id,
      listCacheParams,
    );

    if (cached) {
      if (cached.stale) {
        this.refreshFlatListInBackground(appData, listCacheParams);
      }

      return sliceToTake(cached.items);
    }

    // Typed/caption filters need a deep scan (the API has no type filter), which
    // can take many sequential Meta calls. On a cold cache, try the recent window
    // first; if it already fills `take`, answer with it and deep-scan in the
    // background. Otherwise (e.g. photos on a reel-heavy account) scan deep now —
    // the gallery streams behind Suspense, so this no longer blocks the page.
    const needsDeepScan = this.needsDeepScan(listCacheParams);
    const recent = await this.fetchFlatList(
      appData,
      listCacheParams,
      INSTAGRAM_FEED_LIMIT,
    );

    if (!needsDeepScan || recent.length >= (take ?? 1)) {
      await this.client.setCachedFlatList(
        appData._id,
        listCacheParams,
        recent,
        {
          partial: needsDeepScan,
        },
      );

      if (needsDeepScan) {
        this.refreshFlatListInBackground(appData, listCacheParams);
      }

      return sliceToTake(recent);
    }

    const items = await this.fetchFlatList(
      appData,
      listCacheParams,
      INSTAGRAM_FEED_SCAN_LIMIT,
    );

    await this.client.setCachedFlatList(appData._id, listCacheParams, items);

    return sliceToTake(items);
  }

  private needsDeepScan(params: InstagramListCacheParams) {
    return params.mediaType !== "both" || Boolean(params.query?.trim());
  }

  private async fetchFlatList(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    params: InstagramListCacheParams,
    maxPosts: number,
  ) {
    const posts = await this.client.listMedia(appData, { maxPosts });
    return this.filterAndSortFlatMedia(posts, params);
  }

  /** Fire-and-forget full refresh; one runner per params via a Redis lock. */
  private refreshFlatListInBackground(
    appData: ConnectedAppData<InstagramAppData, ConnectedOauthAppTokens>,
    params: InstagramListCacheParams,
  ) {
    const logger = this.loggerFactory("refreshFlatListInBackground");

    void (async () => {
      try {
        const acquired = await this.client.acquireListRefreshLock(
          appData._id,
          params,
        );

        if (!acquired) return;

        const maxPosts = this.needsDeepScan(params)
          ? INSTAGRAM_FEED_SCAN_LIMIT
          : INSTAGRAM_FEED_LIMIT;

        const items = await this.fetchFlatList(appData, params, maxPosts);

        await this.client.setCachedFlatList(appData._id, params, items);
        logger.debug(
          { appId: appData._id, params, count: items.length },
          "Refreshed Instagram list in background",
        );
      } catch (error) {
        logger.warn(
          { appId: appData._id, params, error },
          "Background Instagram list refresh failed",
        );
      }
    })();
  }

  private filterAndSortFlatMedia(
    posts: InstagramApiMedia[],
    query: InstagramMediaListQuery,
  ): InstagramFlatMedia[] {
    let items = flattenInstagramMedia(posts, query.carousel ?? "slides");

    if (query.mediaType && query.mediaType !== "both") {
      items = items.filter((item) => item.type === query.mediaType);
    }

    items = items.filter((item) =>
      matchesCaptionQuery(item.caption, query.query),
    );

    const sort = query.sort ?? "newest";
    return [...items].sort((a, b) => {
      if (sort === "mostLiked") {
        return (b.likes ?? 0) - (a.likes ?? 0);
      }

      const aTime = a.timestamp ? Date.parse(a.timestamp) : 0;
      const bTime = b.timestamp ? Date.parse(b.timestamp) : 0;
      return sort === "oldest" ? aTime - bTime : bTime - aTime;
    });
  }

  private toAssetProviderItem(
    appId: string,
    item: InstagramFlatMedia,
  ): AssetProviderItem {
    const description = firstCaptionLine(item.caption);
    if (item.fromVideo) {
      const coverUrl = stablePosterPath(appId, item.id);
      return {
        id: `${item.id}${VIDEO_COVER_ID_SUFFIX}`,
        mediaType: "photo",
        url: coverUrl,
        previewUrl: coverUrl,
        mimeType: "image/jpeg",
        alt: description || item.caption || item.id,
        description: description || undefined,
        slideIndex: item.isCarouselSlide ? item.slideIndex + 1 : undefined,
        videoCover: true,
        likes: item.likes,
      };
    }

    return {
      id: item.id,
      mediaType: item.type,
      url: stableMediaPath(appId, item.id),
      previewUrl:
        item.type === "video"
          ? stablePosterPath(appId, item.id)
          : stableMediaPath(appId, item.id),
      mimeType: item.type === "video" ? "video/mp4" : "image/jpeg",
      alt: description || item.caption || item.id,
      description: description || undefined,
      slideIndex: item.isCarouselSlide ? item.slideIndex + 1 : undefined,
      likes: item.likes,
    };
  }

  private toBlockItem(appId: string, item: InstagramFlatMedia) {
    const mediaUrl = item.fromVideo
      ? stablePosterPath(appId, item.id)
      : stableMediaPath(appId, item.id);

    const posterUrl =
      item.type === "video" ? stablePosterPath(appId, item.id) : mediaUrl;

    return {
      id: item.id,
      type: item.type,
      isPhoto: item.type === "photo",
      isVideo: item.type === "video",
      fromVideo: !!item.fromVideo,
      url: mediaUrl,
      posterUrl,
      caption: item.caption,
      permalink: item.permalink,
      timestamp: item.timestamp,
      alt: item.caption || item.id,
      slideIndex: item.slideIndex,
      likes: item.likes,
    };
  }
}

export default InstagramConnectedApp;
