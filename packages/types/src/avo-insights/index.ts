import type { AllKeys } from "@hacado/i18n";
import type { ConnectedAppData } from "../apps/connected-app.data";
import type { SubscriptionFeature } from "../billing";
import type {
  EmailCommunicationDraft,
  TemplateResourceReference,
} from "../communication";
import type { IServicesContainer } from "../services";
import type { RequiredPermission, SessionUser } from "../users";

export const insightCategories = [
  "scheduling",
  "customers",
  "marketing",
  "operations",
  "growth",
] as const;

export type InsightCategory = (typeof insightCategories)[number];
export type CoreInsightAsset =
  | "page"
  | "email"
  | "banner"
  | "social"
  | "discount";

/** App materials are namespaced by installation ID and app-local material ID. */
export type AppInsightAsset = `app:${string}:${string}`;
export type InsightAsset = CoreInsightAsset | AppInsightAsset;
export type InsightMaterialDefinition = {
  asset: InsightAsset;
  label: AllKeys;
  permissions: RequiredPermission[];
  feature?: SubscriptionFeature;
  /** Roots supplied by a saved material binding; no URL is required. */
  bindingArgumentRoots?: string[];
  /** Optional conditional root that hides this material when unavailable. */
  bindingGuardRoot?: string;
  /** Optional declared argument root containing a customer-facing URL. */
  bindingLinkRoot?: string;
  /** Optional provider-owned guidance for using this material in generated content. */
  bindingExamples?: Record<string, unknown>;
  bindingInstructions?: string;
  bindingRequiredVariables?: string[];
  bindingPrivateVariables?: string[];
  suggestedForDetectors?: string[];
};

export type AppInsightMaterialDefinition = InsightMaterialDefinition & {
  asset: AppInsightAsset;
};

export type InsightMaterialPresentation =
  | { kind: "image" }
  | { kind: "app"; appName: string }
  | { kind: "markdown"; title: string; markdown: string };

export function isInsightAsset(value: string): value is InsightAsset {
  return (
    ["page", "email", "banner", "social", "discount"].includes(value) ||
    /^app:[a-zA-Z0-9_-]{1,100}:[a-z0-9-]{1,60}$/.test(value)
  );
}

export type InsightStatus = "active" | "resolved" | "expired" | "invalidated";

export type InsightFactFormat =
  | "text"
  | "number"
  | "currency"
  | "date"
  | "datetime"
  | "time-list"
  | "percent";

export type InsightFact = {
  value: string | number;
  /** Full translation key, including the owning app or core namespace. */
  label?: AllKeys;
  /** Defaults to true. This controls presentation, not authorization. */
  isVisible?: boolean;
  /** Percent values use percentage points: 25 displays as 25%. */
  format?: InsightFactFormat;
};

export type InsightFacts = Record<string, InsightFact>;

export function insightFactValue(fact: InsightFacts[string] | undefined) {
  return fact?.value;
}

export function insightFactValues(
  facts: InsightFacts,
): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(facts).map(([key, fact]) => [key, insightFactValue(fact)!]),
  );
}

export function visibleInsightFacts(facts: InsightFacts) {
  return Object.entries(facts).filter(
    ([, fact]) =>
      fact.isVisible !== false &&
      fact.value !== "" &&
      fact.value !== undefined &&
      fact.value !== null,
  );
}

export type InsightAction = {
  id: string;
  label?: AllKeys;
  permissions?: RequiredPermission[];
  href?: string;
  assets?: InsightAsset[];
} & (
  | { kind: "link" | "prepare" }
  | { kind: "app"; appId: string; appActionId: string }
);

export type InsightNotificationText = {
  key: AllKeys;
  args?: Record<string, string | number>;
};

export type InsightNotificationContent = {
  title: InsightNotificationText;
  message: InsightNotificationText;
};

export type InsightNotifications = {
  dashboard: InsightNotificationContent;
  push: InsightNotificationContent;
  /** Reserved content only. New-insight emails are not delivered yet. */
  email?: InsightNotificationContent;
};

export type InsightEvaluationTrigger = "automatic" | "manual" | "revalidation";
export type InsightMaterialSelection = {
  assets: InsightAsset[];
  brief: string;
  materialReferences?: InsightMaterialReference[];
  updatedAt: Date;
};

export type InsightEmailAction = "customer-message" | "template";
export type InsightTarget =
  | { type: "company" }
  | { type: "customer"; customerId: string; giftCardId?: string }
  | { type: "appointment"; appointmentId: string; customerId: string }
  | { type: "member"; memberId: string };

export type InsightMaterialPreferences = Partial<
  Record<InsightAsset, { preferredAction: string }>
> & {
  email?: { preferredAction: "send-to-target" | "create-template" };
};

export type InsightMaterialBinding = TemplateResourceReference;

export type InsightMaterialReference = Pick<
  InsightMaterialBinding,
  "provider" | "asset" | "resourceId"
>;

export type InsightEmailDraft = {
  preparationId: string;
  revision: string;
  target: { customerId: string } | { appointmentId: string };
  message: EmailCommunicationDraft;
  templateArguments?: Record<string, unknown>;
  bindings?: InsightMaterialBinding[];
};

export type InsightCandidate = {
  detectorId: string;
  notifications: InsightNotifications;
  /** Primary subject; entityRefs still describe all related records. */
  target: InsightTarget;
  materials: InsightMaterialPreferences;
  detectorLabel?: AllKeys;
  staleAfterMs?: number;
  occurrenceKey: string;
  category: InsightCategory;
  priority: "normal" | "high" | "urgent";
  /** Each fact describes its presentation; values contain verified data, never HTML. */
  facts: InsightFacts;
  entityRefs: Array<{ type: string; id: string }>;
  memberIds: string[];
  appIds: string[];
  permissions: RequiredPermission[];
  feature?: SubscriptionFeature;
  actions: InsightAction[];
  expiresAt: Date;
  groupKey?: string;
};

export type AvoInsight = InsightCandidate & {
  _id: string;
  organizationId: string;
  status: InsightStatus;
  revision: string;
  createdAt: Date;
  updatedAt: Date;
  evaluatedAt: Date;
  notificationStatus?: "pending" | "sent" | "suppressed";
  manualResolution?: { memberId: string; at: Date };
};

export type InsightPreference = {
  _id: string;
  organizationId: string;
  memberId: string;
  insightId: string;
  readRevision?: string;
  dismissed?: boolean;
  snoozedUntil?: Date;
  materialSelection?: InsightMaterialSelection;
};

export type InsightView = AvoInsight & {
  materialStatus?: InsightPreparation["status"];
  unread: boolean;
  dismissed: boolean;
  snoozedUntil?: Date;
  stale: boolean;
};

export type InsightFeed = {
  groups: Array<{
    insight: InsightView;
    related: Array<Pick<AvoInsight, "detectorId" | "detectorLabel">>;
  }>;
  total: number;
  unread: number;
  dismissible: number;
};

export type InsightFeedResponse = InsightFeed & {
  settings: InsightSettings;
  canManage: boolean;
  regionalOccasions: Array<{ id: string; name: string }>;
};

export type InsightDetailResponse = {
  insight: AvoInsight;
  assets: InsightAsset[];
  materials: InsightMaterialDefinition[];
  materialSelection: InsightMaterialSelection | null;
  preparations: InsightPreparation[];
  preparationsHasMore: boolean;
  preparationSummary: { readyAssets: string[]; preparing: boolean };
  emailAction: InsightEmailAction;
  materialStatus?: InsightPreparationJob["status"];
  appActions: Array<Extract<InsightAction, { kind: "app" }>>;
};

export type InsightApiResponse = InsightFeedResponse | InsightDetailResponse;

export type InsightOperationResponse =
  | { ok: true }
  | InsightEmailDraft
  | InsightPreparation
  | { execution: InsightExecution; preparation?: InsightPreparation };

export type InsightPreparationAccepted = { preparations: InsightPreparation[] };

export type Occasion = {
  id: string;
  name: string;
  date: string;
  country: string;
  region?: string;
};

export type InsightConfiguration = {
  disable?: boolean;
  [key: string]: unknown;
};

export type InsightSettings = {
  enabled: boolean;
  insights: {
    [insightId: string]: InsightConfiguration;
    seasonal: InsightConfiguration & {
      leadDays: number;
      disabledOccasions: string[];
      regionalOccasions: string[];
    };
  };
};

export type InsightPreparation = {
  _id: string;
  organizationId: string;
  insightId: string;
  revision: string;
  memberId: string;
  asset: InsightAsset;
  source?: { type: "template"; templateId: string };
  materialBindings?: InsightMaterialBinding[];
  materialBindingsKey?: string;
  material?: InsightMaterialDefinition;
  status: "queued" | "preparing" | "ready" | "failed";
  brief: string;
  ownerBrief?: string;
  attemptId?: string;
  result?: {
    id?: string;
    editHref?: string;
    summary?: string;
    presentation?: InsightMaterialPresentation;
    data?: Record<string, unknown>;
  };
  error?: string;
  createdAt: Date;
  updatedAt: Date;
};

export const INSIGHT_PREPARATION_STALE_MS = 20 * 60_000;

export function isInsightPreparationRunning(
  preparation: Pick<InsightPreparation, "status" | "updatedAt">,
  now = Date.now(),
) {
  return (
    ["queued", "preparing"].includes(preparation.status) &&
    now - +new Date(preparation.updatedAt) < INSIGHT_PREPARATION_STALE_MS
  );
}

export type InsightPreparationJob = {
  _id: string;
  organizationId: string;
  user: SessionUser;
  insightId: string;
  revision: string;
  assets: InsightAsset[];
  brief: string;
  materialBindings?: InsightMaterialBinding[];
  preparationIds: string[];
  attemptIds: Record<string, string>;
  notifiedAt?: Date;
  status: "queued" | "preparing" | "ready" | "failed";
  createdAt: Date;
  updatedAt: Date;
};

export type InsightExecution = {
  _id: string;
  organizationId: string;
  insightId: string;
  preparationId?: string;
  bindings?: InsightMaterialBinding[];
  revision: string;
  memberId: string;
  status: "executing" | "queued" | "failed" | "unknown";
  dispatchClaimedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type InsightDetectorContext = {
  organizationId: string;
  services: IServicesContainer;
  now: Date;
};

export interface AvoInsightDetector {
  id: string;
  label?: AllKeys;
  appName?: string;
  appDisplayName?: AllKeys;
  category?: InsightCategory;
  cadence: "interval" | "daily" | "weekly";
  feature?: SubscriptionFeature;
  events: string[];
  detect(context: InsightDetectorContext): Promise<InsightCandidate[]>;
  /** Required for direct email sending; called at approval and delivery. */
  validateAction?(
    insight: InsightCandidate,
    action: { asset: InsightAsset; kind: string },
    context: InsightDetectorContext,
  ): Promise<boolean>;
}

export interface IAvoInsightProvider {
  getInsightDetectors(app: ConnectedAppData): AvoInsightDetector[];
}

export type InsightAccess = {
  user: SessionUser;
  accessibleAppIds: Set<string>;
};
