import type {
  AssetProviderDescribe,
  AssetProviderItem,
  AssetProviderSearchInput,
  AssetProviderSearchResult,
  IAssetProvider,
} from "@hacado/types/apps";
import type { IStockMediaProvider } from "@hacado/types/stock-media";
import type { UnsplashPhoto } from "@hacado/types/unsplash";

export const UNSPLASH_ASSET_PROVIDER_ID = "unsplash";

export class UnsplashAssetProvider implements IAssetProvider {
  public constructor(private readonly stock: IStockMediaProvider) {}

  public describe(): AssetProviderDescribe {
    return {
      id: UNSPLASH_ASSET_PROVIDER_ID,
      label: "Unsplash",
      mediaTypes: ["photo"],
      trackSelection: true,
    };
  }

  public async search(
    input: AssetProviderSearchInput,
  ): Promise<AssetProviderSearchResult> {
    if (input.mediaType !== "photo") {
      return { items: [], total: 0, page: Math.max(1, input.page ?? 1) };
    }

    const page = Math.max(1, input.page ?? 1);
    const perPage = Math.min(30, Math.max(1, input.perPage ?? 24));
    const result = await this.stock.search({
      provider: "unsplash",
      mediaType: "photo",
      query: input.query,
      page,
      perPage,
    });

    const photos = result.items as UnsplashPhoto[];

    return {
      page: result.page,
      total: result.total,
      items: photos.map((photo) => ({
        id: `unsplash:${photo.id}`,
        mediaType: "photo" as const,
        url: photo.urls.regular,
        previewUrl: photo.urls.small,
        mimeType: "image/jpeg",
        alt: photo.alt ?? photo.photographer.name,
        width: photo.width,
        height: photo.height,
        likes: photo.likes,
        credits: {
          name: photo.photographer.name,
          url: photo.photographer.profileUrl,
          sourceName: "Unsplash",
          sourceUrl: photo.unsplashUrl,
        },
        selection: { downloadLocation: photo.downloadLocation },
      })),
    };
  }

  public async trackSelection(item: AssetProviderItem): Promise<void> {
    const downloadLocation =
      item.selection &&
      typeof item.selection === "object" &&
      "downloadLocation" in item.selection &&
      typeof (item.selection as { downloadLocation?: unknown })
        .downloadLocation === "string"
        ? (item.selection as { downloadLocation: string }).downloadLocation
        : undefined;

    if (!downloadLocation) {
      throw new Error("Unsplash download location is missing");
    }

    await this.stock.trackDownload({
      provider: "unsplash",
      downloadLocation,
    });
  }
}
