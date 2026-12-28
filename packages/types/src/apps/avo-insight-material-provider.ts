import type {
  AppInsightMaterialDefinition,
  InsightAsset,
  InsightCandidate,
  InsightMaterialPresentation,
} from "../avo-insights";
import type { EventSource } from "../events";
import type { AIAgentRunContext, AIAgentRunResult } from "./ai-agent-provider";
import type { ConnectedAppData } from "./connected-app.data";
export type InsightMaterialPreparationResult = AIAgentRunResult & {
  presentation?: InsightMaterialPresentation;
};

/** App-owned material lifecycle. Implementations only prepare private, reviewable content. */
export interface IAvoInsightMaterialProvider {
  getInsightMaterialAssets(
    app: ConnectedAppData,
  ): AppInsightMaterialDefinition[];
  /** Optional contextual discovery. Returned materials are suggested automatically. */
  getInsightMaterialAssetsForInsight?(
    app: ConnectedAppData,
    insight: InsightCandidate,
  ): AppInsightMaterialDefinition[];
  prepareInsightMaterial(
    app: ConnectedAppData,
    input: {
      asset: InsightAsset;
      brief: string;
      websiteUrl: string;
      insight?: InsightCandidate;
    },
    context: AIAgentRunContext,
  ): Promise<InsightMaterialPreparationResult>;
  saveInsightMaterial(
    app: ConnectedAppData,
    asset: InsightAsset,
    data: Record<string, unknown>,
    context?: {
      insight: InsightCandidate;
      actor: EventSource;
      preparationId: string;
    },
  ): Promise<{ id: string; editHref: string }>;
  /** Resolve current JSON-compatible arguments for a saved material and recheck availability. */
  resolveInsightMaterialBinding?(
    app: ConnectedAppData,
    asset: InsightAsset,
    savedId: string,
    insight: InsightCandidate,
  ): Promise<{ arguments: Record<string, unknown>; version?: string } | null>;
  previewInsightMaterial?(
    app: ConnectedAppData,
    asset: InsightAsset,
    data: Record<string, unknown>,
  ): Promise<{ content: Uint8Array; contentType: string }>;
}
