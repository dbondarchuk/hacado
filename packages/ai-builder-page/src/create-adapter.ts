import {
  catalogFromSchemas,
  createAdapterFromCatalog,
  mergeBlockCatalogs,
  type BlockCatalogEntry,
  type BuilderAIAdapter,
  type BuilderKind,
} from "@hacado/ai-builder-core";
import { PAGE_BLOCK_AI_CATALOG_META } from "@hacado/page-builder/blocks/ai-catalog-meta";
import { EditorBlockDefaults } from "@hacado/page-builder/blocks/defaults";
import { EditorBlocksSchema as PageSchemas } from "@hacado/page-builder/blocks/schema";
import {
  designTokensFromPageBuilder,
  styleCatalogFromPageBuilder,
} from "./style-catalog";

export type { ConnectedAppRef } from "./connected-apps";
export {
  designTokensFromPageBuilder,
  styleCatalogFromPageBuilder,
} from "./style-catalog";

export function createPageBuilderAIAdapter(input: {
  builder: Extract<BuilderKind, "page" | "footer">;
  /** App catalogs are composed by the caller; the adapter has no app-store dependency. */
  additionalBlocks?: BlockCatalogEntry[];
}): BuilderAIAdapter {
  // Do not import `@hacado/page-builder/blocks` here — that registry is
  // `"use client"` and AI capabilities would be missing in API routes.
  const core = catalogFromSchemas({
    schemas: PageSchemas,
    defaults: EditorBlockDefaults,
    providerName: "core",
    meta: PAGE_BLOCK_AI_CATALOG_META,
  });

  const additionalBlocks = input.additionalBlocks ?? [];

  return createAdapterFromCatalog({
    builder: input.builder,
    blocks: mergeBlockCatalogs(core, additionalBlocks),
    styles: styleCatalogFromPageBuilder(),
    designTokens: designTokensFromPageBuilder(),
    cacheKeyPrefix: `${input.builder}:${additionalBlocks
      .map((block) =>
        JSON.stringify([block.providerName, block.type, block.defaultMetadata]),
      )
      .sort()
      .join(",")}`,
  });
}
