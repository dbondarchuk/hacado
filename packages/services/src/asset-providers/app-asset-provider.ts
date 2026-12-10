import type {
  AssetProviderDescribe,
  AssetProviderItem,
  AssetProviderSearchInput,
  AssetProviderSearchResult,
  ConnectedAppData,
  IAssetCatalog,
  IAssetProvider,
} from "@hacado/types/apps";

export function appAssetProviderId(appId: string): string {
  return `app:${appId}`;
}

export function parseAppAssetProviderId(id: string): string | null {
  if (!id.startsWith("app:")) return null;

  return id.slice(4) || null;
}

export class AppAssetProvider implements IAssetProvider {
  public constructor(
    private readonly appData: ConnectedAppData,
    private readonly catalog: IAssetCatalog,
    private readonly describeOverride?: AssetProviderDescribe,
  ) {}

  public describe(): AssetProviderDescribe {
    if (this.describeOverride) {
      return this.describeOverride;
    }

    const account = this.appData.account;
    const username =
      account && "username" in account ? account.username : undefined;

    return {
      id: appAssetProviderId(this.appData._id),
      label: username || this.appData.name,
      mediaTypes: ["photo", "video"],
      trackSelection: Boolean(this.catalog.trackAssetSelection),
    };
  }

  public async search(
    input: AssetProviderSearchInput,
  ): Promise<AssetProviderSearchResult> {
    return this.catalog.searchAssets(this.appData, input);
  }

  public async trackSelection(item: AssetProviderItem): Promise<void> {
    if (!this.catalog.trackAssetSelection) {
      return;
    }

    await this.catalog.trackAssetSelection(this.appData, item);
  }
}
