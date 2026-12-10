import type {
  AssetMediaType,
  AssetProviderDescribe,
  AssetProviderItem,
  AssetProviderSearchResult,
} from "@hacado/types/apps";
import { fetchAdminApi } from "./utils";

export type ListAssetProvidersParams = {
  onlyAssets?: boolean;
  allowImages?: boolean;
  allowVideos?: boolean;
};

export type SearchAssetProviderParams = {
  query?: string;
  mediaType?: AssetMediaType;
  page?: number;
  limit?: number;
  accept?: string[];
  allowPrivate?: boolean;
};

export async function listProviders(
  params: ListAssetProvidersParams = {},
): Promise<AssetProviderDescribe[]> {
  const searchParams = new URLSearchParams();

  if (params.onlyAssets) searchParams.set("onlyAssets", "1");
  if (params.allowImages === false) searchParams.set("allowImages", "0");
  if (params.allowVideos === false) searchParams.set("allowVideos", "0");

  const qs = searchParams.toString();
  const response = await fetchAdminApi(
    `/asset-providers${qs ? `?${qs}` : ""}`,
    { method: "GET" },
  );

  return response.json<AssetProviderDescribe[]>();
}

export async function search(
  providerId: string,
  params: SearchAssetProviderParams = {},
): Promise<AssetProviderSearchResult> {
  const searchParams = new URLSearchParams();
  const mediaType = params.mediaType ?? "photo";

  searchParams.set("type", mediaType);

  if (params.query) searchParams.set("query", params.query);
  if (params.page != null) searchParams.set("page", String(params.page));
  if (params.limit != null) searchParams.set("limit", String(params.limit));
  if (params.allowPrivate) searchParams.set("allowPrivate", "1");
  if (params.accept?.length) {
    for (const accept of params.accept) {
      searchParams.append("accept", accept);
    }
  }

  const qs = searchParams.toString();
  const response = await fetchAdminApi(
    `/asset-providers/${encodeURIComponent(providerId)}/search${qs ? `?${qs}` : ""}`,
    { method: "GET" },
  );

  return response.json<AssetProviderSearchResult>();
}

export async function trackSelection(
  providerId: string,
  item: AssetProviderItem,
): Promise<{ ok: true }> {
  const response = await fetchAdminApi(
    `/asset-providers/${encodeURIComponent(providerId)}/track-selection`,
    {
      method: "POST",
      body: JSON.stringify({ item }),
    },
  );

  return response.json<{ ok: true }>();
}
