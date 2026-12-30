import type {
  AvoInsight,
  InsightAction,
  InsightAsset,
  InsightEmailAction,
  InsightEmailDraft,
  InsightExecution,
  InsightMaterialBinding,
  InsightMaterialDefinition,
  InsightMaterialReference,
  InsightMaterialSelection,
  InsightPreparation,
  InsightSettings,
  InsightView,
} from "@hacado/types/avo-insights";
import type { DiscountUpdateModel } from "@hacado/types/booking";
import type { EmailCommunicationDraft } from "@hacado/types/communication";
import type { StylingConfiguration } from "@hacado/types/configuration/styling";

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Request failed");

  return result as T;
}

export type InsightFeedResponse = {
  groups: Array<{
    insight: InsightView;
    related: Array<Pick<AvoInsight, "detectorId" | "detectorLabel">>;
  }>;
  total: number;
  unread: number;
  dismissible: number;
  settings: InsightSettings;
  canManage: boolean;
  regionalOccasions?: Array<{ id: string; name: string }>;
};

export type InsightDetailResponse = {
  insight: AvoInsight;
  assets: InsightAsset[];
  preparations: InsightPreparation[];
  preparationsHasMore: boolean;
  preparationSummary: { readyAssets: InsightAsset[]; preparing: boolean };
  emailAction: InsightEmailAction;
  materialStatus?: InsightPreparation["status"];
  materials: InsightMaterialDefinition[];
  materialSelection: InsightMaterialSelection | null;
  appActions: InsightAction[];
};

export type InsightEmailPreviewResponse = {
  html: string;
  subject: string;
  args: Record<string, unknown>;
};

export const avoInsights = {
  saveMaterialSelection: (
    insightId: string,
    revision: string,
    assets: InsightAsset[],
    brief: string,
    materialReferences: InsightMaterialReference[],
  ) =>
    request("/api/avo/insights", {
      operation: "saveMaterialSelection",
      insightId,
      revision,
      assets,
      brief,
      materialReferences,
    }),
  selectMaterial: (
    insightId: string,
    revision: string,
    reference: InsightMaterialReference,
    brief: string,
    assets: InsightAsset[],
  ) =>
    request<InsightPreparation>("/api/avo/insights", {
      operation: "selectMaterial",
      insightId,
      revision,
      reference,
      brief,
      assets,
    }),
  draftDiscount: (insightId: string, revision: string, brief: string) =>
    request<DiscountUpdateModel>("/api/avo/insights", {
      operation: "draftDiscount",
      insightId,
      revision,
      brief,
    }),
  previewPageStyling: (preparationId: string) =>
    request<StylingConfiguration>(
      `/api/avo/insights/preview?id=${encodeURIComponent(preparationId)}`,
    ),
  previewEmail: (preparationId: string) =>
    request<InsightEmailPreviewResponse>(
      `/api/avo/insights/preview?id=${encodeURIComponent(preparationId)}`,
    ),
  list: (params: Record<string, string> = {}) =>
    request<InsightFeedResponse>(
      `/api/avo/insights?${new URLSearchParams(params)}`,
    ),
  get: (insightId: string, preparationOffset = 0, brief?: string) =>
    request<InsightDetailResponse>(
      `/api/avo/insights?${new URLSearchParams({ insight: insightId, preparationOffset: String(preparationOffset), ...(brief !== undefined ? { brief } : {}) })}`,
    ),
  emailDraft: (preparationId: string) =>
    request<InsightEmailDraft>("/api/avo/insights", {
      operation: "emailDraft",
      preparationId,
    }),
  useEmailTemplate: (
    insightId: string,
    revision: string,
    templateId: string,
    materialReferences: InsightMaterialReference[] = [],
  ) =>
    request<InsightPreparation>("/api/avo/insights", {
      operation: "useEmailTemplate",
      insightId,
      revision,
      templateId,
      materialReferences,
    }),
  sendEmail: async (
    preparationId: string,
    revision: string,
    message: EmailCommunicationDraft,
    reviewedBindings: InsightMaterialBinding[] = [],
  ) => {
    const result = await request<{ execution: InsightExecution }>(
      "/api/avo/insights",
      {
        operation: "sendEmail",
        preparationId,
        revision,
        message,
        reviewedBindings,
      },
    );

    if (result.execution.status !== "queued") {
      throw new Error(
        "This delivery is pending or uncertain. Review the communication logs before trying again.",
      );
    }

    return result;
  },
  setResolved: (insightId: string, revision: string, resolved = true) =>
    request("/api/avo/insights", {
      operation: "resolution",
      insightId,
      revision,
      resolved,
    }),
  preference: (
    insightId: string,
    action: "read" | "dismiss" | "snooze" | "restore",
    snoozeDuration: "tomorrow" | "three-days" | "next-week" = "tomorrow",
  ) =>
    request("/api/avo/insights", {
      operation: "preference",
      insightId,
      action,
      snoozeDuration,
    }),
  dismissMany: (filters: {
    memberId?: string;
    entityId?: string;
    entityType?: string;
    view?: string;
    category?: string;
  }) => request("/api/avo/insights", { operation: "dismissMany", ...filters }),
  settings: (settings: InsightSettings) =>
    request("/api/avo/insights", { operation: "settings", ...settings }),
  refresh: () => request("/api/avo/insights", { operation: "refresh" }),
  prepare: (
    insightId: string,
    revision: string,
    assets: InsightAsset[],
    brief: string,
    rememberSelection = true,
    regenerate = false,
    materialReferences: InsightMaterialReference[] = [],
    selectionAssets?: InsightAsset[],
  ) =>
    request<{ preparations: InsightPreparation[] }>("/api/avo/insights", {
      operation: "prepare",
      insightId,
      revision,
      assets,
      brief,
      rememberSelection,
      regenerate,
      materialReferences,
      selectionAssets,
    }),
  execute: async (
    insightId: string,
    revision: string,
    action: "save" | "app",
    preparationId?: string,
    insightActionId?: string,
  ) => {
    const result = await request<{
      preparation?: InsightPreparation;
      execution: InsightExecution;
    }>("/api/avo/insights", {
      operation: "execute",
      insightId,
      revision,
      action,
      preparationId,
      insightActionId,
    });

    if (result.execution.status !== "queued") {
      throw new Error(
        "This action is pending or its outcome is uncertain. Review the existing action before trying again.",
      );
    }

    return result;
  },
};
