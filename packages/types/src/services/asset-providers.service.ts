import type {
  AssetProviderDescribe,
  AssetProviderItem,
  AssetProviderSearchInput,
  AssetProviderSearchResult,
  IAssetProvider,
} from "../apps/asset-provider";

export type ListAssetProvidersInput = {
  /** When true, skip Unsplash, Pexels, and connected apps. */
  onlyAssets?: boolean;
  allowImages?: boolean;
  allowVideos?: boolean;
};

export interface IAssetProvidersService {
  listProviders(
    input?: ListAssetProvidersInput,
  ): Promise<AssetProviderDescribe[]>;
  getProvider(id: string): Promise<IAssetProvider | null>;
  search(
    id: string,
    input: AssetProviderSearchInput,
  ): Promise<AssetProviderSearchResult>;
  trackSelection(id: string, item: AssetProviderItem): Promise<void>;
}
