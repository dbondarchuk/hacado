import type {
  InsightAsset,
  InsightMaterialReference,
} from "@hacado/types/avo-insights";

export type MaterialSelectionProvider = {
  asset: InsightAsset;
  provider: string;
  resourceId?: string;
};

/** Select resource materials independently of the content materials being prepared. */
export function planInsightMaterialReferences(
  providers: MaterialSelectionProvider[],
  assets: InsightAsset[],
  selected: InsightAsset[],
  override?: InsightMaterialReference,
  forceNewAsset?: InsightAsset,
) {
  const references: InsightMaterialReference[] = [];
  for (const provider of providers) {
    if (
      !assets.includes(provider.asset) &&
      !(assets.includes("email") && selected.includes(provider.asset))
    ) {
      continue;
    }

    const id =
      override?.asset === provider.asset &&
      override.provider === provider.provider
        ? override.resourceId
        : forceNewAsset === provider.asset
          ? undefined
          : provider.resourceId;

    if (!id) return { references, missing: provider };

    references.push({
      provider: provider.provider,
      asset: provider.asset,
      resourceId: id,
    });
  }

  return { references, missing: undefined };
}
