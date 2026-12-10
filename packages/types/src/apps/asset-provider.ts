import type { ConnectedAppData } from "./connected-app.data";

export type AssetMediaType = "photo" | "video";

export type AssetProviderCredits = {
  name: string;
  url: string;
  sourceName?: string;
  sourceUrl?: string;
};

export type AssetProviderItem = {
  id: string;
  mediaType: AssetMediaType;
  url: string;
  previewUrl: string;
  mimeType: string;
  alt: string;
  width?: number;
  height?: number;
  credits?: AssetProviderCredits;
  likes?: number;
  /** Caption / description shown under the tile (e.g. first line of an Instagram caption). */
  description?: string;
  /** 1-based carousel slide number when the item came from a multi-slide album. */
  slideIndex?: number;
  /** The item is the cover image of a video; the selector prefixes its description with "Cover". */
  videoCover?: boolean;
  /** Provider-private payload for `trackSelection` (e.g. Unsplash downloadLocation). */
  selection?: unknown;
};

export type AssetProviderDescribe = {
  id: string;
  label: string;
  mediaTypes: AssetMediaType[];
  trackSelection: boolean;
};

export type AssetProviderSearchInput = {
  query?: string;
  mediaType: AssetMediaType;
  page?: number;
  perPage?: number;
};

export type AssetProviderSearchResult = {
  items: AssetProviderItem[];
  total: number;
  page: number;
};

/**
 * Selector-facing contract. Built-in sources (library, Unsplash, Pexels) and
 * adapters for connected apps implement this. No `appData`.
 */
export interface IAssetProvider {
  describe(): AssetProviderDescribe;
  search(input: AssetProviderSearchInput): Promise<AssetProviderSearchResult>;
  trackSelection?(item: AssetProviderItem): Promise<void>;
}

export type AssetCatalogSearchInput = AssetProviderSearchInput;

export type AssetResolveResult = {
  url: string;
  mimeType: string;
  /** When set, used as the video poster / thumbnail redirect. */
  posterUrl?: string;
};

/**
 * App-scope interface (`asset-provider`). Every method receives `appData` first.
 */
export interface IAssetCatalog {
  describeAssets?(
    appData: ConnectedAppData,
  ): Promise<Omit<AssetProviderDescribe, "id"> | AssetProviderDescribe>;
  searchAssets(
    appData: ConnectedAppData,
    input: AssetCatalogSearchInput,
  ): Promise<AssetProviderSearchResult>;
  resolveAsset(
    appData: ConnectedAppData,
    assetId: string,
  ): Promise<AssetResolveResult | null>;
  trackAssetSelection?(
    appData: ConnectedAppData,
    item: AssetProviderItem,
  ): Promise<void>;
}
