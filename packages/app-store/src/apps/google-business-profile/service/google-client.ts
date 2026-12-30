import { OAuth2Client } from "google-auth-library";
import { GBP_CATEGORIES_MAX } from "../const";
import {
  GBP_POST_CTA_ACTIONS,
  type GbpCategory,
  type GbpListPage,
  type GbpMediaItem,
  type GbpPost,
  type GbpPostCtaAction,
  type GbpReviewItem,
  type GbpReviewSummary,
  type GbpSearchKeyword,
} from "../models";
import type { GoogleLocation, GoogleSpecialHours } from "./mapping";
import {
  GBP_DAILY_METRICS,
  mapSearchKeyword,
  type GoogleDailyMetricSeries,
} from "./performance";

type GoogleReviewMediaItem = {
  thumbnailUrl?: string;
  thumbnailLabel?: string;
  videoUrl?: string;
};

type GoogleReviewPayload = {
  reviewId?: string;
  name?: string;
  reviewer?: {
    displayName?: string;
    profilePhotoUri?: string;
    profilePhotoUrl?: string;
  };
  starRating?: number | string;
  comment?: string;
  createTime?: string;
  updateTime?: string;
  reviewReply?: { comment?: string };
  reviewMediaItems?: GoogleReviewMediaItem[];
};

export function googleReviewPhotoUrls(
  items: GoogleReviewMediaItem[] | undefined,
): string[] {
  return (items ?? [])
    .map((item) => item.thumbnailUrl?.trim())
    .filter((url): url is string => Boolean(url));
}

const STAR_RATING: Record<string, number> = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
};

export function mapGoogleReview(
  review: GoogleReviewPayload,
  index = 0,
): GbpReviewItem {
  const rating =
    typeof review.starRating === "number"
      ? review.starRating
      : (STAR_RATING[review.starRating ?? ""] ?? 0);

  const reviewId =
    review.reviewId ||
    (review.name?.includes("/reviews/")
      ? review.name.split("/reviews/").pop()
      : undefined) ||
    review.name ||
    `review-${index}`;

  const photoUrls = googleReviewPhotoUrls(review.reviewMediaItems);

  return {
    id: reviewId,
    reviewId,
    author: review.reviewer?.displayName || "Google user",
    rating,
    comment: review.comment ?? "",
    createTime: review.createTime,
    updateTime: review.updateTime,
    profilePhotoUrl:
      review.reviewer?.profilePhotoUri || review.reviewer?.profilePhotoUrl,
    photoUrls,
    reply: review.reviewReply?.comment,
  };
}

export function reviewResourceId(review: {
  id?: string;
  reviewId?: string;
}): string {
  const raw = review.reviewId || review.id || "";
  if (raw.includes("/reviews/")) {
    return raw.split("/reviews/").pop() || raw;
  }

  return raw;
}

export function v4ReviewName(
  accountName: string,
  locationName: string,
  reviewId: string,
): string {
  return `${v4LocationParent(accountName, locationName)}/reviews/${reviewResourceId({ reviewId })}`;
}

const ACCOUNT_API = "https://mybusinessaccountmanagement.googleapis.com/v1";
const INFO_API = "https://mybusinessbusinessinformation.googleapis.com/v1";
const PLACE_ACTIONS_API = "https://mybusinessplaceactions.googleapis.com/v1";
const REVIEWS_API = "https://businessprofilereviews.googleapis.com/v1alpha";
const MY_BUSINESS_API = "https://mybusiness.googleapis.com/v4";
const PERFORMANCE_API = "https://businessprofileperformance.googleapis.com/v1";

export function performanceLocationName(locationName: string): string {
  const locationId = locationName.includes("/locations/")
    ? locationName.split("/locations/")[1]
    : locationName.replace(/^locations\//, "");

  return `locations/${locationId}`;
}

export function v4LocationParent(
  accountName: string,
  locationName: string,
): string {
  const account = accountName.startsWith("accounts/")
    ? accountName
    : `accounts/${accountName}`;

  const locationId = locationName.includes("/locations/")
    ? locationName.split("/locations/")[1]
    : locationName.replace(/^locations\//, "");

  return `${account}/locations/${locationId}`;
}

function mapMediaItem(item: {
  name?: string;
  mediaFormat?: string;
  locationAssociation?: { category?: string };
  googleUrl?: string;
  thumbnailUrl?: string;
  description?: string;
  createTime?: string;
}): GbpMediaItem | undefined {
  if (!item.name) return undefined;

  return {
    name: item.name,
    mediaFormat: item.mediaFormat,
    category: item.locationAssociation?.category,
    googleUrl: item.googleUrl,
    thumbnailUrl: item.thumbnailUrl,
    description: item.description,
    createTime: item.createTime,
  };
}

const GBP_POST_CTA_BY_NUMBER: Array<GbpPostCtaAction | undefined> = [
  undefined,
  "BOOK",
  "ORDER",
  "SHOP",
  "LEARN_MORE",
  "SIGN_UP",
  undefined,
  "CALL",
];

function mapCtaActionType(value: unknown): GbpPostCtaAction | undefined {
  if (typeof value === "number") {
    return GBP_POST_CTA_BY_NUMBER[value];
  }

  if (typeof value !== "string" || !value) {
    return undefined;
  }

  if (/^\d+$/.test(value)) {
    return GBP_POST_CTA_BY_NUMBER[Number(value)];
  }

  const actionType = value.replace(/^ACTION_TYPE_/, "");

  return (GBP_POST_CTA_ACTIONS as readonly string[]).includes(actionType)
    ? (actionType as GbpPostCtaAction)
    : undefined;
}

function mapLocalPost(post: {
  name?: string;
  summary?: string;
  topicType?: string;
  state?: string;
  searchUrl?: string;
  createTime?: string;
  updateTime?: string;
  media?: Array<{ googleUrl?: string; thumbnailUrl?: string }>;
  callToAction?: { actionType?: string | number; url?: string };
  event?: { title?: string };
}): GbpPost | undefined {
  if (!post.name) return undefined;

  const media = post.media?.[0];
  const actionType = mapCtaActionType(post.callToAction?.actionType);

  return {
    name: post.name,
    summary: post.summary,
    topicType: post.topicType,
    state: post.state,
    searchUrl: post.searchUrl,
    createTime: post.createTime,
    updateTime: post.updateTime,
    mediaUrl: media?.thumbnailUrl || media?.googleUrl,
    callToAction: actionType
      ? { actionType, url: post.callToAction?.url }
      : undefined,
    eventTitle: post.event?.title,
  };
}

export type GoogleClientDeps = {
  fetchImpl?: typeof fetch;
};

export class GoogleAuthorizationExpiredError extends Error {
  constructor() {
    super("Google authorization expired");
    this.name = "GoogleAuthorizationExpiredError";
  }
}

export function isInvalidGoogleGrant(error: unknown) {
  if (!error || typeof error !== "object") {
    return false;
  }

  const value = error as {
    code?: unknown;
    message?: unknown;
    response?: { data?: { error?: unknown } };
  };

  const bodyError =
    typeof value.response?.data?.error === "string"
      ? value.response.data.error
      : "";

  const message = typeof value.message === "string" ? value.message : "";
  const code = typeof value.code === "string" ? value.code : "";

  return (
    bodyError === "invalid_grant" ||
    code === "invalid_grant" ||
    message.includes("invalid_grant")
  );
}

export function isGooglePlaceActionsUnavailable(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message;
  return (
    message.includes("Google API 403:") &&
    (message.includes("mybusinessplaceactions") ||
      message.includes("Place Actions API"))
  );
}

function clampPageSize(pageSize: number | undefined, max: number) {
  if (pageSize == null || !Number.isFinite(pageSize)) {
    return 10;
  }

  return Math.min(max, Math.max(1, Math.trunc(pageSize)));
}

async function googleFetch<T>(
  client: OAuth2Client,
  url: string,
  init: RequestInit | undefined,
  fetchImpl: typeof fetch,
): Promise<T> {
  let accessToken: string | null | undefined;

  try {
    const result = await client.getAccessToken();
    accessToken = result.token;
  } catch (error) {
    if (isInvalidGoogleGrant(error)) {
      throw new GoogleAuthorizationExpiredError();
    }

    throw error;
  }

  if (!accessToken) {
    throw new Error("Missing Google access token");
  }

  const response = await fetchImpl(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-GOOG-API-FORMAT-VERSION": "2",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Google API ${response.status}: ${body.slice(0, 500)}`);
  }

  if (response.status === 204) return {} as T;

  return (await response.json()) as T;
}

export class GoogleBusinessProfileClient {
  private readonly fetchImpl: typeof fetch;

  public constructor(
    private readonly client: OAuth2Client,
    deps: GoogleClientDeps = {},
  ) {
    this.fetchImpl = deps.fetchImpl ?? fetch;
  }

  public async listAccounts(): Promise<
    Array<{ name: string; accountName?: string; type?: string }>
  > {
    const accounts: Array<{
      name: string;
      accountName?: string;
      type?: string;
    }> = [];

    let pageToken: string | undefined;

    do {
      const params = new URLSearchParams({ pageSize: "20" });
      if (pageToken) params.set("pageToken", pageToken);

      const data = await googleFetch<{
        accounts?: Array<{
          name: string;
          accountName?: string;
          type?: string;
        }>;
        nextPageToken?: string;
      }>(
        this.client,
        `${ACCOUNT_API}/accounts?${params.toString()}`,
        undefined,
        this.fetchImpl,
      );

      accounts.push(...(data.accounts ?? []));
      pageToken = data.nextPageToken;
    } while (pageToken);

    return accounts;
  }

  public async listLocations(
    accountName: string,
    readMask: string,
  ): Promise<GoogleLocation[]> {
    const locations: GoogleLocation[] = [];
    let pageToken: string | undefined;

    do {
      const params = new URLSearchParams({
        readMask,
        pageSize: "100",
      });

      if (pageToken) params.set("pageToken", pageToken);

      const data = await googleFetch<{
        locations?: GoogleLocation[];
        nextPageToken?: string;
      }>(
        this.client,
        `${INFO_API}/${accountName}/locations?${params.toString()}`,
        undefined,
        this.fetchImpl,
      );

      locations.push(...(data.locations ?? []));
      pageToken = data.nextPageToken;
    } while (pageToken);

    return locations;
  }

  public async hasAccountLocation(
    accountName: string,
    locationName: string,
  ): Promise<boolean> {
    try {
      await googleFetch(
        this.client,
        `${MY_BUSINESS_API}/${v4LocationParent(accountName, locationName)}`,
        undefined,
        this.fetchImpl,
      );

      return true;
    } catch {
      return false;
    }
  }

  public async getLocation(
    locationName: string,
    readMask: string,
  ): Promise<GoogleLocation> {
    const name = locationName.startsWith("locations/")
      ? locationName
      : locationName.includes("/locations/")
        ? `locations/${locationName.split("/locations/")[1]}`
        : locationName;

    return googleFetch<GoogleLocation>(
      this.client,
      `${INFO_API}/${name}?readMask=${encodeURIComponent(readMask)}`,
      undefined,
      this.fetchImpl,
    );
  }

  public async patchLocation(
    locationName: string,
    updateMask: string,
    body: Record<string, unknown>,
    validateOnly = false,
  ): Promise<GoogleLocation> {
    const name = locationName.includes("/locations/")
      ? `locations/${locationName.split("/locations/")[1]}`
      : locationName;

    const params = new URLSearchParams({ updateMask });
    if (validateOnly) params.set("validateOnly", "true");

    return googleFetch<GoogleLocation>(
      this.client,
      `${INFO_API}/${name}?${params.toString()}`,
      { method: "PATCH", body: JSON.stringify(body) },
      this.fetchImpl,
    );
  }

  public async listCategories(args: {
    regionCode: string;
    languageCode: string;
    filter?: string;
    maxResults?: number;
  }): Promise<GbpCategory[]> {
    const maxResults = args.maxResults ?? GBP_CATEGORIES_MAX;
    const params = new URLSearchParams({
      regionCode: args.regionCode,
      languageCode: args.languageCode,
      view: "BASIC",
      pageSize: "100",
    });

    if (args.filter) params.set("filter", args.filter);

    const categories: GbpCategory[] = [];
    let pageToken: string | undefined;

    do {
      if (pageToken) params.set("pageToken", pageToken);
      const data = await googleFetch<{
        categories?: Array<{ name?: string; displayName?: string }>;
        nextPageToken?: string;
      }>(
        this.client,
        `${INFO_API}/categories?${params.toString()}`,
        undefined,
        this.fetchImpl,
      );

      for (const category of data.categories ?? []) {
        if (!category.name) continue;

        categories.push({
          name: category.name,
          displayName: category.displayName,
        });

        if (categories.length >= maxResults) {
          return categories;
        }
      }

      pageToken = data.nextPageToken;
    } while (pageToken);

    return categories;
  }

  public async listPlaceActionLinks(locationName: string): Promise<
    Array<{
      name?: string;
      uri?: string;
      placeActionType?: string;
      isEditable?: boolean;
    }>
  > {
    const id = locationName.includes("/locations/")
      ? locationName.split("/locations/")[1]
      : locationName.replace(/^locations\//, "");

    try {
      const data = await googleFetch<{
        placeActionLinks?: Array<{
          name?: string;
          uri?: string;
          placeActionType?: string;
          isEditable?: boolean;
        }>;
      }>(
        this.client,
        `${PLACE_ACTIONS_API}/locations/${id}/placeActionLinks`,
        undefined,
        this.fetchImpl,
      );

      return data.placeActionLinks ?? [];
    } catch (error) {
      if (isGooglePlaceActionsUnavailable(error)) {
        return [];
      }

      throw error;
    }
  }

  public async upsertAppointmentLink(
    locationName: string,
    uri: string,
  ): Promise<void> {
    const id = locationName.includes("/locations/")
      ? locationName.split("/locations/")[1]
      : locationName.replace(/^locations\//, "");

    const existing = (await this.listPlaceActionLinks(locationName)).find(
      (link) => link.placeActionType === "APPOINTMENT",
    );

    if (existing?.name) {
      if (existing.uri === uri) return;

      await googleFetch(
        this.client,
        `${PLACE_ACTIONS_API}/${existing.name}?updateMask=uri`,
        { method: "PATCH", body: JSON.stringify({ uri }) },
        this.fetchImpl,
      );

      return;
    }

    await googleFetch(
      this.client,
      `${PLACE_ACTIONS_API}/locations/${id}/placeActionLinks`,
      {
        method: "POST",
        body: JSON.stringify({
          uri,
          placeActionType: "APPOINTMENT",
        }),
      },
      this.fetchImpl,
    );
  }

  public async listReviews(
    locationName: string,
    pageSize = 50,
    fetchAll = true,
  ): Promise<{ reviews: GbpReviewItem[]; summary: GbpReviewSummary }> {
    const id = locationName.includes("/locations/")
      ? locationName.split("/locations/")[1]
      : locationName.replace(/^locations\//, "");

    const reviews: GbpReviewItem[] = [];
    let pageToken: string | undefined;
    let totalSize: number | undefined;
    do {
      const params = new URLSearchParams({
        pageSize: String(pageSize),
        orderBy: "updateTime desc",
      });

      if (pageToken) params.set("pageToken", pageToken);

      const data = await googleFetch<{
        reviews?: GoogleReviewPayload[];
        totalSize?: number;
        nextPageToken?: string;
      }>(
        this.client,
        `${REVIEWS_API}/locations/${id}/reviews?${params.toString()}`,
        undefined,
        this.fetchImpl,
      );

      reviews.push(
        ...(data.reviews ?? []).map((review, index) =>
          mapGoogleReview(review, reviews.length + index),
        ),
      );

      totalSize = data.totalSize ?? totalSize;
      pageToken = data.nextPageToken;
    } while (fetchAll && pageToken);

    const ratings = reviews
      .map((review) => review.rating)
      .filter((rating) => rating >= 1 && rating <= 5);

    const averageRating = ratings.length
      ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
      : 0;

    return {
      reviews,
      summary: {
        averageRating,
        reviewCount: totalSize ?? reviews.length,
      },
    };
  }

  public async getReview(
    locationName: string,
    reviewId: string,
  ): Promise<GbpReviewItem | undefined> {
    const id = locationName.includes("/locations/")
      ? locationName.split("/locations/")[1]
      : locationName.replace(/^locations\//, "");

    const name = reviewResourceId({ reviewId });

    try {
      const data = await googleFetch<GoogleReviewPayload>(
        this.client,
        `${REVIEWS_API}/locations/${id}/reviews/${encodeURIComponent(name)}`,
        undefined,
        this.fetchImpl,
      );

      return mapGoogleReview(data);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("Google API 404:")
      ) {
        return undefined;
      }

      throw error;
    }
  }

  public async updateReviewReply(
    accountName: string,
    locationName: string,
    reviewId: string,
    comment: string,
  ): Promise<void> {
    await googleFetch(
      this.client,
      `${MY_BUSINESS_API}/${v4ReviewName(accountName, locationName, reviewId)}/reply`,
      { method: "PUT", body: JSON.stringify({ comment }) },
      this.fetchImpl,
    );
  }

  public async deleteReviewReply(
    accountName: string,
    locationName: string,
    reviewId: string,
  ): Promise<void> {
    await googleFetch(
      this.client,
      `${MY_BUSINESS_API}/${v4ReviewName(accountName, locationName, reviewId)}/reply`,
      { method: "DELETE" },
      this.fetchImpl,
    );
  }

  public async getReviewSummary(
    locationName: string,
    fallback?: GbpReviewSummary,
  ): Promise<GbpReviewSummary> {
    const id = locationName.includes("/locations/")
      ? locationName.split("/locations/")[1]
      : locationName.replace(/^locations\//, "");

    try {
      const data = await googleFetch<{
        averageRating?: number;
        reviewCount?: number;
      }>(
        this.client,
        `${REVIEWS_API}/locations/${id}/reviewSummary`,
        undefined,
        this.fetchImpl,
      );

      return {
        averageRating: data.averageRating ?? 0,
        reviewCount: data.reviewCount ?? 0,
      };
    } catch {
      if (fallback) return fallback;

      return (await this.listReviews(locationName)).summary;
    }
  }

  public specialHoursPayload(
    specialHours: GoogleSpecialHours,
  ): Record<string, unknown> {
    return { specialHours };
  }

  public async listMedia(
    accountName: string,
    locationName: string,
    options: { pageToken?: string; pageSize?: number } = {},
  ): Promise<GbpListPage<GbpMediaItem>> {
    const parent = v4LocationParent(accountName, locationName);
    const params = new URLSearchParams({
      pageSize: String(clampPageSize(options.pageSize, 100)),
    });

    if (options.pageToken) params.set("pageToken", options.pageToken);

    const data = await googleFetch<{
      mediaItems?: Array<Parameters<typeof mapMediaItem>[0]>;
      nextPageToken?: string;
    }>(
      this.client,
      `${MY_BUSINESS_API}/${parent}/media?${params.toString()}`,
      undefined,
      this.fetchImpl,
    );

    const items: GbpMediaItem[] = [];

    for (const item of data.mediaItems ?? []) {
      const mapped = mapMediaItem(item);
      if (mapped) items.push(mapped);
    }

    return { items, nextPageToken: data.nextPageToken };
  }

  public async createMedia(
    accountName: string,
    locationName: string,
    input: {
      sourceUrl: string;
      category: string;
      description?: string;
    },
  ): Promise<GbpMediaItem> {
    const parent = v4LocationParent(accountName, locationName);
    const data = await googleFetch<Parameters<typeof mapMediaItem>[0]>(
      this.client,
      `${MY_BUSINESS_API}/${parent}/media`,
      {
        method: "POST",
        body: JSON.stringify({
          mediaFormat: "PHOTO",
          locationAssociation: { category: input.category },
          sourceUrl: input.sourceUrl,
          ...(input.description && input.category !== "COVER"
            ? { description: input.description }
            : {}),
        }),
      },
      this.fetchImpl,
    );

    const mapped = mapMediaItem(data);
    if (!mapped) {
      throw new Error("Google did not return a media item");
    }

    return mapped;
  }

  public async deleteMedia(mediaName: string): Promise<void> {
    await googleFetch(
      this.client,
      `${MY_BUSINESS_API}/${mediaName}`,
      { method: "DELETE" },
      this.fetchImpl,
    );
  }

  public async listLocalPosts(
    accountName: string,
    locationName: string,
    options: { pageToken?: string; pageSize?: number } = {},
  ): Promise<GbpListPage<GbpPost>> {
    const parent = v4LocationParent(accountName, locationName);
    const params = new URLSearchParams({
      pageSize: String(clampPageSize(options.pageSize, 100)),
    });

    if (options.pageToken) params.set("pageToken", options.pageToken);

    const data = await googleFetch<{
      localPosts?: Array<Parameters<typeof mapLocalPost>[0]>;
      posts?: Array<Parameters<typeof mapLocalPost>[0]>;
      nextPageToken?: string;
    }>(
      this.client,
      `${MY_BUSINESS_API}/${parent}/localPosts?${params.toString()}`,
      undefined,
      this.fetchImpl,
    );

    const raw = data.localPosts ?? data.posts ?? [];
    const rawPosts = Array.isArray(raw) ? raw : [raw];
    const items: GbpPost[] = [];

    for (const post of rawPosts) {
      const mapped = mapLocalPost(post);
      if (mapped) items.push(mapped);
    }

    return { items, nextPageToken: data.nextPageToken || undefined };
  }

  public async createLocalPost(
    accountName: string,
    locationName: string,
    body: Record<string, unknown>,
  ): Promise<GbpPost> {
    const parent = v4LocationParent(accountName, locationName);
    const data = await googleFetch<Parameters<typeof mapLocalPost>[0]>(
      this.client,
      `${MY_BUSINESS_API}/${parent}/localPosts`,
      { method: "POST", body: JSON.stringify(body) },
      this.fetchImpl,
    );

    const mapped = mapLocalPost(data);
    if (!mapped) {
      throw new Error("Google did not return a local post");
    }

    return mapped;
  }

  public async patchLocalPost(
    postName: string,
    input: {
      summary: string;
      callToAction?: { actionType: string; url?: string };
      media?: Array<{ mediaFormat: "PHOTO"; sourceUrl: string }>;
    },
  ): Promise<GbpPost> {
    const body: Record<string, unknown> = { summary: input.summary };
    const mask = ["summary"];

    if (input.callToAction) {
      body.callToAction = input.callToAction;
      mask.push("callToAction.actionType", "callToAction.url");
    }

    if (input.media !== undefined) {
      body.media = input.media;
      mask.push("media");
    }

    const params = new URLSearchParams({ updateMask: mask.join(",") });
    const data = await googleFetch<Parameters<typeof mapLocalPost>[0]>(
      this.client,
      `${MY_BUSINESS_API}/${postName}?${params.toString()}`,
      { method: "PATCH", body: JSON.stringify(body) },
      this.fetchImpl,
    );

    const mapped = mapLocalPost(data);
    if (!mapped) {
      throw new Error("Google did not return a local post");
    }

    return mapped;
  }

  public async deleteLocalPost(postName: string): Promise<void> {
    await googleFetch(
      this.client,
      `${MY_BUSINESS_API}/${postName}`,
      { method: "DELETE" },
      this.fetchImpl,
    );
  }

  public async fetchDailyMetrics(input: {
    locationName: string;
    start: { year: number; month: number; day: number };
    end: { year: number; month: number; day: number };
  }): Promise<GoogleDailyMetricSeries[]> {
    const location = performanceLocationName(input.locationName);
    const params = new URLSearchParams();
    for (const metric of GBP_DAILY_METRICS) {
      params.append("dailyMetrics", metric);
    }

    params.set("dailyRange.start_date.year", String(input.start.year));
    params.set("dailyRange.start_date.month", String(input.start.month));
    params.set("dailyRange.start_date.day", String(input.start.day));
    params.set("dailyRange.end_date.year", String(input.end.year));
    params.set("dailyRange.end_date.month", String(input.end.month));
    params.set("dailyRange.end_date.day", String(input.end.day));

    const data = await googleFetch<{
      multiDailyMetricTimeSeries?: Array<{
        dailyMetricTimeSeries?: GoogleDailyMetricSeries[];
      }>;
    }>(
      this.client,
      `${PERFORMANCE_API}/${location}:fetchMultiDailyMetricsTimeSeries?${params.toString()}`,
      undefined,
      this.fetchImpl,
    );

    const series: GoogleDailyMetricSeries[] = [];
    for (const group of data.multiDailyMetricTimeSeries ?? []) {
      series.push(...(group.dailyMetricTimeSeries ?? []));
    }

    return series;
  }

  public async listSearchKeywords(input: {
    locationName: string;
    start: { year: number; month: number };
    end: { year: number; month: number };
    limit: number;
  }): Promise<GbpSearchKeyword[]> {
    const location = performanceLocationName(input.locationName);
    const keywords: GbpSearchKeyword[] = [];
    let pageToken: string | undefined;

    do {
      const params = new URLSearchParams({
        "monthlyRange.start_month.year": String(input.start.year),
        "monthlyRange.start_month.month": String(input.start.month),
        "monthlyRange.end_month.year": String(input.end.year),
        "monthlyRange.end_month.month": String(input.end.month),
        pageSize: String(Math.min(100, Math.max(1, input.limit))),
      });

      if (pageToken) params.set("pageToken", pageToken);

      const data = await googleFetch<{
        searchKeywordsCounts?: Array<{
          searchKeyword?: string;
          insightsValue?: { value?: string; threshold?: string };
        }>;
        nextPageToken?: string;
      }>(
        this.client,
        `${PERFORMANCE_API}/${location}/searchkeywords/impressions/monthly?${params.toString()}`,
        undefined,
        this.fetchImpl,
      );

      for (const item of data.searchKeywordsCounts ?? []) {
        const mapped = mapSearchKeyword(item);
        if (mapped) keywords.push(mapped);
        if (keywords.length >= input.limit) return keywords;
      }

      pageToken = data.nextPageToken;
    } while (pageToken);

    return keywords;
  }
}
