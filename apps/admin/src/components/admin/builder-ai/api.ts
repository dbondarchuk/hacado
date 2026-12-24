import type {
  BlockAICapability,
  BuilderKind,
} from "@hacado/ai-builder-core/client";

export type BuilderAIDocumentAction = {
  id: string;
  /** Full i18n key for `useI18n()` (e.g. `builder.ai.actions.improveDocument`). */
  labelKey: string;
  /** English fallback / chat message. */
  label: string;
  kind?: string;
};

export async function fetchBuilderAICapabilities(input: {
  builder: BuilderKind;
  blockType?: string;
}): Promise<{
  capabilities?: BlockAICapability[];
  documentActions?: BuilderAIDocumentAction[];
  imageGenerationEnabled?: boolean;
}> {
  const params = new URLSearchParams({ builder: input.builder });

  if (input.blockType) {
    params.set("blockType", input.blockType);
  }

  const response = await fetch(`/api/builder-ai/capabilities?${params}`);

  if (!response.ok) {
    throw new Error("Failed to load AI capabilities");
  }

  return response.json();
}
