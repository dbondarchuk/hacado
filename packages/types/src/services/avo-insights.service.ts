import type { ConnectedApp } from "../apps";
import type {
  AvoInsight,
  AvoInsightDetector,
  InsightAccess,
  InsightAsset,
  InsightCandidate,
  InsightEmailDraft,
  InsightEvaluationTrigger,
  InsightFeed,
  InsightMaterialDefinition,
  InsightMaterialReference,
  InsightPreparation,
  InsightSettings,
} from "../avo-insights";
import type { WithDatabaseId } from "../database";
import type { SessionUser } from "../users";
import type { IServicesContainer } from "./container";

export type InsightAccessResult = {
  services: IServicesContainer;
  service: IAvoInsightsService;
  access: InsightAccess;
  apps: ConnectedApp[];
};

export type InsightFeedOptions = {
  memberId?: string;
  entityType?: string;
  entityId?: string;
  view?: string;
  category?: string;
  page?: number;
  limit?: number;
};

export interface IAvoInsightsService {
  readonly organizationId: string;
  readonly services: IServicesContainer;
  settings(): Promise<InsightSettings>;
  setSettings(settings: InsightSettings): Promise<void>;
  ensureScheduler(): Promise<void>;
  detectors(
    now: Date,
    includeDisabled?: boolean,
  ): Promise<AvoInsightDetector[]>;
  validateMaterialAction(
    insight: InsightCandidate,
    asset: InsightAsset,
    kind: string,
  ): Promise<boolean>;
  evaluate(options?: {
    event?: string;
    trigger?: InsightEvaluationTrigger;
    detectorId?: string;
    force?: boolean;
    now?: Date;
  }): Promise<void>;
  list(
    access: InsightAccess,
    options?: InsightFeedOptions,
  ): Promise<InsightFeed>;
  dismissFiltered(
    access: InsightAccess,
    options?: InsightFeedOptions,
  ): Promise<void>;
  get(
    id: string,
    access: InsightAccess,
    revalidate?: boolean,
    allowInactive?: boolean,
  ): Promise<WithDatabaseId<AvoInsight>>;
  preference(
    id: string,
    access: InsightAccess,
    action: "read" | "dismiss" | "snooze" | "restore",
    snoozeDuration?: "tomorrow" | "three-days" | "next-week",
  ): Promise<void>;
  rememberMaterialSelection(
    id: string,
    access: InsightAccess,
    assets: InsightAsset[],
    brief: string,
    materialReferences?: InsightMaterialReference[],
  ): Promise<void>;
  materialSelection(
    id: string,
    access: InsightAccess,
  ): Promise<{
    assets: InsightAsset[];
    materialReferences: InsightMaterialReference[];
    brief: string;
    updatedAt: Date;
  } | null>;
  saveMaterialSelection(
    id: string,
    revision: string,
    assets: InsightAsset[],
    brief: string,
    references: InsightMaterialReference[],
    access: InsightAccess,
  ): Promise<void>;
  emailDraft(
    preparationId: string,
    access: InsightAccess,
    revalidate?: boolean,
  ): Promise<InsightEmailDraft>;
  selectInsightMaterial(
    id: string,
    revision: string,
    reference: InsightMaterialReference,
    brief: string,
    access: InsightAccess,
    assets: InsightAsset[],
  ): Promise<InsightPreparation>;
  prepareEmailFromTemplate(
    id: string,
    revision: string,
    templateId: string,
    access: InsightAccess,
    materialReferences?: InsightMaterialReference[],
  ): Promise<InsightPreparation>;
  setResolved(
    id: string,
    access: InsightAccess,
    revision: string,
    resolved: boolean,
  ): Promise<WithDatabaseId<AvoInsight> | undefined>;
  materialStatus(
    id: string,
    revision: string,
  ): Promise<"ready" | "failed" | "preparing" | "queued">;
  materialDefinitions(
    access: InsightAccess,
    insight?: AvoInsight,
  ): Promise<InsightMaterialDefinition[]>;
  allowedAssets(
    insight: AvoInsight,
    access: InsightAccess,
  ): Promise<InsightAsset[]>;
  preparations(
    id: string,
    access: InsightAccess,
    offset?: number,
  ): Promise<{
    items: WithDatabaseId<InsightPreparation>[];
    hasMore: boolean;
  }>;
  preparationSummary(
    insight: AvoInsight,
    access: InsightAccess,
    brief: string,
  ): Promise<{
    readyAssets: InsightAsset[];
    preparing: boolean;
  }>;
  iteratePreparations(
    id: string,
    access: InsightAccess,
  ): AsyncGenerator<WithDatabaseId<InsightPreparation>, void, unknown>;
  uiEnabled(user: SessionUser | null | undefined): Promise<boolean>;
  getAccessForUser(user: SessionUser): Promise<InsightAccessResult>;
}
