import {
  catalogFromSchemas,
  createAdapterFromCatalog,
} from "@hacado/ai-builder-core";
import { EditorBlocksDefinition } from "@hacado/email-builder/blocks/ai-catalog-meta";
import { EditorBlockDefaults } from "@hacado/email-builder/blocks/defaults";
import { EditorBlocksSchema } from "@hacado/email-builder/blocks/schema";

export function createEmailBuilderAIAdapter() {
  return createAdapterFromCatalog({
    builder: "email",
    blocks: catalogFromSchemas({
      schemas: EditorBlocksSchema,
      defaults: EditorBlockDefaults,
      meta: EditorBlocksDefinition,
      providerName: "core",
    }),
    styles: [],
    cacheKeyPrefix: "email",
  });
}
