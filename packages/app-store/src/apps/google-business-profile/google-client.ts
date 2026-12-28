import { OAuth2Client } from "google-auth-library";
import type { GoogleLocation, GoogleSpecialHours } from "./mapping";
import type { GbpCategory, GbpReviewItem, GbpReviewSummary } from "./models";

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
};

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

  return {
    id: review.reviewId || review.name || `review-${index}`,
    author: review.reviewer?.displayName || "Google user",
    rating,
    comment: review.comment ?? "",
    createTime: review.createTime,
    updateTime: review.updateTime,
    profilePhotoUrl:
      review.reviewer?.profilePhotoUri || review.reviewer?.profilePhotoUrl,
    reply: review.reviewReply?.comment,
  };
}

const ACCOUNT_API = "https://mybusinessaccountmanagement.googleapis.com/v1";
const INFO_API = "https://mybusinessbusinessinformation.googleapis.com/v1";
const PLACE_ACTIONS_API = "https://mybusinessplaceactions.googleapis.com/v1";
const REVIEWS_API = "https://businessprofilereviews.googleapis.com/v1alpha";

export type GoogleClientDeps = {
  fetchImpl?: typeof fetch;
};

async function googleFetch<T>(
  client: OAuth2Client,
  url: string,
  init: RequestInit | undefined,
  fetchImpl: typeof fetch,
): Promise<T> {
  const token = await client.getAccessToken();
  const accessToken = typeof token === "string" ? token : token?.token;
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
    const data = await googleFetch<{
      accounts?: Array<{ name: string; accountName?: string; type?: string }>;
    }>(this.client, `${ACCOUNT_API}/accounts`, undefined, this.fetchImpl);

    return data.accounts ?? [];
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
  }): Promise<GbpCategory[]> {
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
      }

      pageToken = data.nextPageToken;
    } while (pageToken && categories.length < 500);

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
  ): Promise<{ reviews: GbpReviewItem[]; summary: GbpReviewSummary }> {
    const id = locationName.includes("/locations/")
      ? locationName.split("/locations/")[1]
      : locationName.replace(/^locations\//, "");

    const data = await googleFetch<{
      reviews?: GoogleReviewPayload[];
      totalSize?: number;
    }>(
      this.client,
      `${REVIEWS_API}/locations/${id}/reviews?pageSize=${pageSize}&orderBy=${encodeURIComponent("updateTime desc")}`,
      undefined,
      this.fetchImpl,
    );

    const reviews = (data.reviews ?? []).map((review, index) =>
      mapGoogleReview(review, index),
    );

    return {
      reviews,
      summary: {
        averageRating: 0,
        reviewCount: data.totalSize ?? reviews.length,
      },
    };
  }

  public async getReviewSummary(
    locationName: string,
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
      const listed = await this.listReviews(locationName, 1);
      return listed.summary;
    }
  }

  public specialHoursPayload(
    specialHours: GoogleSpecialHours,
  ): Record<string, unknown> {
    return { specialHours };
  }
}
