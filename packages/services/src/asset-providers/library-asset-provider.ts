import type {
  AssetProviderDescribe,
  AssetProviderSearchInput,
  AssetProviderSearchResult,
  IAssetProvider,
} from "@hacado/types/apps";
import type { IAssetsService } from "@hacado/types/services";
import { buildAssetUrl } from "@hacado/utils/file";

export const LIBRARY_ASSET_PROVIDER_ID = "assets";

export class LibraryAssetProvider implements IAssetProvider {
  public constructor(
    private readonly assetsService: IAssetsService,
    private readonly websiteUrl: string,
    private readonly options: {
      accept?: string[];
      allowPrivate?: boolean;
    } = {},
  ) {}

  public describe(): AssetProviderDescribe {
    return {
      id: LIBRARY_ASSET_PROVIDER_ID,
      label: "Assets",
      mediaTypes: ["photo", "video"],
      trackSelection: false,
    };
  }

  public async search(
    input: AssetProviderSearchInput,
  ): Promise<AssetProviderSearchResult> {
    const page = Math.max(1, input.page ?? 1);
    const perPage = Math.min(80, Math.max(1, input.perPage ?? 24));
    const mediaAccept = input.mediaType === "video" ? ["video/*"] : ["image/*"];

    const accept = this.options.accept?.length
      ? this.options.accept.filter((entry) =>
          mediaAccept.some(
            (media) =>
              entry === "*" ||
              entry === media ||
              (media.endsWith("/*") && entry.startsWith(media.slice(0, -1))) ||
              (entry.endsWith("/*") && media.startsWith(entry.slice(0, -1))),
          ),
        )
      : mediaAccept;

    const result = await this.assetsService.getAssets({
      search: input.query,
      accept: accept.length ? accept : mediaAccept,
      limit: perPage,
      offset: (page - 1) * perPage,
      isPrivate: this.options.allowPrivate ? [true, false] : [false],
    });

    return {
      page,
      total: result.total,
      items: result.items.map((asset) => ({
        id: asset._id,
        mediaType: asset.mimeType.startsWith("video/")
          ? ("video" as const)
          : ("photo" as const),
        url: buildAssetUrl(this.websiteUrl, asset.filename),
        previewUrl: buildAssetUrl(this.websiteUrl, asset.filename),
        mimeType: asset.mimeType,
        alt: asset.description || asset.filename,
        selection: asset,
      })),
    };
  }
}
