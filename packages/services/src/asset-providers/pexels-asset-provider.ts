import type {
  AssetProviderDescribe,
  AssetProviderSearchInput,
  AssetProviderSearchResult,
  IAssetProvider,
} from "@hacado/types/apps";
import type { PexelsMedia } from "@hacado/types/pexels";
import type { IStockMediaProvider } from "@hacado/types/stock-media";

export const PEXELS_ASSET_PROVIDER_ID = "pexels";

export class PexelsAssetProvider implements IAssetProvider {
  public constructor(private readonly stock: IStockMediaProvider) {}

  public describe(): AssetProviderDescribe {
    return {
      id: PEXELS_ASSET_PROVIDER_ID,
      label: "Pexels",
      mediaTypes: ["photo", "video"],
      trackSelection: false,
    };
  }

  public async search(
    input: AssetProviderSearchInput,
  ): Promise<AssetProviderSearchResult> {
    const page = Math.max(1, input.page ?? 1);
    const perPage = Math.min(80, Math.max(1, input.perPage ?? 24));
    const result = await this.stock.search({
      provider: "pexels",
      mediaType: input.mediaType,
      query: input.query,
      page,
      perPage,
    });

    const mediaItems = result.items as PexelsMedia[];

    return {
      page: result.page,
      total: result.total,
      items: mediaItems.map((media) => ({
        id: `pexels:${media.type}:${media.id}`,
        mediaType: media.type,
        url: media.url,
        previewUrl: media.previewUrl,
        mimeType: media.mimeType,
        alt: media.alt ?? media.photographer.name,
        width: media.width,
        height: media.height,
        credits: {
          name: media.photographer.name,
          url: media.photographer.profileUrl,
          sourceName: "Pexels",
          sourceUrl: media.pexelsUrl,
        },
      })),
    };
  }
}
