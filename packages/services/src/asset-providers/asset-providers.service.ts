import { getLoggerFactory } from "@hacado/logger";
import type {
  AssetMediaType,
  AssetProviderDescribe,
  AssetProviderItem,
  AssetProviderSearchInput,
  AssetProviderSearchResult,
  IAssetCatalog,
  IAssetProvider,
} from "@hacado/types/apps";
import type {
  IAssetProvidersService,
  IAssetsService,
  IConnectedAppsService,
  ListAssetProvidersInput,
} from "@hacado/types/services";
import type { IStockMediaProvider } from "@hacado/types/stock-media";
import {
  AppAssetProvider,
  appAssetProviderId,
  parseAppAssetProviderId,
} from "./app-asset-provider";
import {
  LIBRARY_ASSET_PROVIDER_ID,
  LibraryAssetProvider,
} from "./library-asset-provider";
import {
  PEXELS_ASSET_PROVIDER_ID,
  PexelsAssetProvider,
} from "./pexels-asset-provider";
import {
  UNSPLASH_ASSET_PROVIDER_ID,
  UnsplashAssetProvider,
} from "./unsplash-asset-provider";

function overlapsMediaTypes(
  providerTypes: AssetMediaType[],
  allowImages: boolean,
  allowVideos: boolean,
): boolean {
  return providerTypes.some(
    (type) =>
      (type === "photo" && allowImages) || (type === "video" && allowVideos),
  );
}

export type AssetProvidersServiceOptions = {
  accept?: string[];
  allowPrivate?: boolean;
};

export class AssetProvidersService implements IAssetProvidersService {
  private readonly loggerFactory = getLoggerFactory("AssetProvidersService");

  public constructor(
    private readonly assetsService: IAssetsService,
    private readonly stockMediaProvider: IStockMediaProvider,
    private readonly connectedAppsService: IConnectedAppsService,
    private readonly websiteUrl: string,
    private readonly options: AssetProvidersServiceOptions = {},
  ) {}

  private libraryProvider(): IAssetProvider {
    return new LibraryAssetProvider(this.assetsService, this.websiteUrl, {
      accept: this.options.accept,
      allowPrivate: this.options.allowPrivate,
    });
  }

  private unsplashProvider(): IAssetProvider {
    return new UnsplashAssetProvider(this.stockMediaProvider);
  }

  private pexelsProvider(): IAssetProvider {
    return new PexelsAssetProvider(this.stockMediaProvider);
  }

  public async listProviders(
    input: ListAssetProvidersInput = {},
  ): Promise<AssetProviderDescribe[]> {
    const logger = this.loggerFactory("listProviders");
    const allowImages = input.allowImages ?? true;
    const allowVideos = input.allowVideos ?? true;
    const providers: AssetProviderDescribe[] = [];

    providers.push(this.libraryProvider().describe());

    if (!input.onlyAssets) {
      if (
        this.stockMediaProvider.isConfigured("unsplash") &&
        allowImages &&
        overlapsMediaTypes(["photo"], allowImages, allowVideos)
      ) {
        providers.push(this.unsplashProvider().describe());
      }

      if (
        this.stockMediaProvider.isConfigured("pexels") &&
        overlapsMediaTypes(["photo", "video"], allowImages, allowVideos)
      ) {
        providers.push(this.pexelsProvider().describe());
      }

      const appProviders = await this.connectedAppsService.invokeAppsByScope<
        IAssetCatalog,
        AssetProviderDescribe | null
      >("asset-provider", async (appData, catalog) => {
        const described = catalog.describeAssets
          ? await catalog.describeAssets(appData)
          : {
              label:
                (appData.account && "username" in appData.account
                  ? appData.account.username
                  : undefined) || appData.name,
              mediaTypes: ["photo", "video"] as AssetMediaType[],
              trackSelection: Boolean(catalog.trackAssetSelection),
            };

        const full: AssetProviderDescribe = {
          id: appAssetProviderId(appData._id),
          label: described.label,
          mediaTypes: described.mediaTypes,
          trackSelection: described.trackSelection,
        };

        if (!overlapsMediaTypes(full.mediaTypes, allowImages, allowVideos)) {
          return null;
        }

        return full;
      });

      for (const provider of appProviders) {
        if (provider) {
          providers.push(provider);
        }
      }
    }

    logger.debug({ count: providers.length }, "Listed asset providers");
    return providers;
  }

  public async getProvider(id: string): Promise<IAssetProvider | null> {
    if (id === LIBRARY_ASSET_PROVIDER_ID) {
      return this.libraryProvider();
    }

    if (id === UNSPLASH_ASSET_PROVIDER_ID) {
      if (!this.stockMediaProvider.isConfigured("unsplash")) return null;

      return this.unsplashProvider();
    }

    if (id === PEXELS_ASSET_PROVIDER_ID) {
      if (!this.stockMediaProvider.isConfigured("pexels")) return null;

      return this.pexelsProvider();
    }

    const appId = parseAppAssetProviderId(id);
    if (!appId) return null;

    try {
      const { app, service } =
        await this.connectedAppsService.getAppService<IAssetCatalog>(appId);

      const described = service.describeAssets
        ? await service.describeAssets(app)
        : undefined;

      return new AppAssetProvider(
        app,
        service,
        described
          ? {
              id: appAssetProviderId(app._id),
              label: described.label,
              mediaTypes: described.mediaTypes,
              trackSelection: described.trackSelection,
            }
          : undefined,
      );
    } catch {
      return null;
    }
  }

  public async search(
    id: string,
    input: AssetProviderSearchInput,
  ): Promise<AssetProviderSearchResult> {
    const provider = await this.getProvider(id);
    if (!provider) {
      throw new Error(`Unknown asset provider: ${id}`);
    }

    return provider.search(input);
  }

  public async trackSelection(
    id: string,
    item: AssetProviderItem,
  ): Promise<void> {
    const provider = await this.getProvider(id);
    if (!provider) {
      throw new Error(`Unknown asset provider: ${id}`);
    }

    if (!provider.describe().trackSelection || !provider.trackSelection) {
      return;
    }

    await provider.trackSelection(item);
  }
}
