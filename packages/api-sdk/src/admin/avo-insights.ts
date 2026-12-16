import type {
  AvoInsight,
  InsightAction,
  InsightAsset,
  InsightEmailAction,
  InsightEmailDraft,
  InsightExecution,
  InsightMaterialDefinition,
  InsightMaterialSelection,
  InsightPreparation,
  InsightSettings,
  InsightView,
} from "@hacado/types/avo-insights";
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

export const avoInsights = {
  previewPageStyling: (preparationId: string) =>
    request<StylingConfiguration>(
      `/api/avo/insights/preview?id=${encodeURIComponent(preparationId)}`,
    ),
  previewEmail: (preparationId: string) =>
    request<{ html: string; subject: string; args: Record<string, unknown> }>(
      `/api/avo/insights/preview?id=${encodeURIComponent(preparationId)}`,
    ),
  list: (params: Record<string, string> = {}) =>
    request<{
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
    }>(`/api/avo/insights?${new URLSearchParams(params)}`),
  get: (insightId: string) =>
    request<{
      insight: AvoInsight;
      assets: InsightAsset[];
      preparations: InsightPreparation[];
      emailAction: InsightEmailAction;
      materialStatus?: InsightPreparation["status"];
      materials: InsightMaterialDefinition[];
      materialSelection: InsightMaterialSelection | null;
      appActions: InsightAction[];
    }>(`/api/avo/insights?insight=${encodeURIComponent(insightId)}`),
  emailDraft: (preparationId: string) =>
    request<InsightEmailDraft>("/api/avo/insights", {
      operation: "emailDraft",
      preparationId,
    }),
  sendEmail: async (
    preparationId: string,
    revision: string,
    message: EmailCommunicationDraft,
  ) => {
    const result = await request<{ execution: InsightExecution }>(
      "/api/avo/insights",
      {
        operation: "sendEmail",
        preparationId,
        revision,
        message,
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
  ) =>
    request<{ preparations: InsightPreparation[] }>("/api/avo/insights", {
      operation: "prepare",
      insightId,
      revision,
      assets,
      brief,
      rememberSelection,
      regenerate,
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
