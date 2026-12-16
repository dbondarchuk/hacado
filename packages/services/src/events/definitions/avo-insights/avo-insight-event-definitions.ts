import type { BaseAllKeys } from "@hacado/i18n/keys";
import type {
  CoreEventPayloadByType,
  EventDefinition,
} from "@hacado/types/events";
import {
  AVO_INSIGHT_DETECTED_EVENT_TYPE,
  AVO_INSIGHT_MATERIALS_PREPARED_EVENT_TYPE,
} from "@hacado/types/events";
import { detectedInsightNotificationContext } from "../../../avo-insights/notifications";

type Payload =
  CoreEventPayloadByType[typeof AVO_INSIGHT_MATERIALS_PREPARED_EVENT_TYPE];

const href = (id: string) =>
  `/dashboard?activeTab=avo-insights&insight=${encodeURIComponent(id)}`;

const key = (payload: Payload) =>
  payload.failedCount
    ? ("admin.avoInsights.preparationFinishedWithErrors" as BaseAllKeys)
    : ("admin.avoInsights.preparationFinished" as BaseAllKeys);

const audience = (payload: Payload) => ({
  memberIds: [payload.memberId],
  requiredPermissions: [
    { resource: "settings" as const, action: "update" as const },
  ],
});

export const AVO_INSIGHT_EVENT_DEFINITIONS: Record<string, EventDefinition> = {
  [AVO_INSIGHT_DETECTED_EVENT_TYPE]: {
    type: AVO_INSIGHT_DETECTED_EVENT_TYPE,
    recordActivity: false,
    emailNotifications: false,
    dashboardNotification: async (envelope, services) => {
      const { insightId } =
        envelope.payload as CoreEventPayloadByType[typeof AVO_INSIGHT_DETECTED_EVENT_TYPE];

      const context = await detectedInsightNotificationContext(
        services,
        envelope.organizationId,
        insightId,
      );

      if (!context) return null;

      return {
        type: "avo-insights-changed",
        audience: context.audience,
        toast: {
          type: context.insight.priority === "normal" ? "info" : "warning",
          ...context.insight.notifications.dashboard,
          action: {
            label: { key: "admin.avoInsights.review" },
            href: href(insightId),
          },
        },
      };
    },
    pushNotification: async (envelope, services) => {
      const { insightId } =
        envelope.payload as CoreEventPayloadByType[typeof AVO_INSIGHT_DETECTED_EVENT_TYPE];

      const context = await detectedInsightNotificationContext(
        services,
        envelope.organizationId,
        insightId,
      );

      if (!context) return null;

      const content = context.insight.notifications.push;
      return {
        title: content.title,
        body: content.message,
        audience: context.audience,
        url: href(insightId),
        tag: `avo-insight-${insightId}`,
      };
    },
  },
  [AVO_INSIGHT_MATERIALS_PREPARED_EVENT_TYPE]: {
    type: AVO_INSIGHT_MATERIALS_PREPARED_EVENT_TYPE,
    recordActivity: (envelope) => {
      const payload = envelope.payload as Payload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: { key: key(payload) },
        description: {
          key: "admin.avoInsights.preparationFinishedDescription" as BaseAllKeys,
          args: {
            readyCount: payload.readyCount,
            failedCount: payload.failedCount,
          },
        },
        source: envelope.source,
        severity: payload.failedCount ? "warning" : "info",
        link: href(payload.insightId),
      };
    },
    dashboardNotification: (envelope) => {
      const payload = envelope.payload as Payload;
      return {
        type: "avo-insights-changed",
        audience: audience(payload),
        toast: {
          type: payload.failedCount ? "warning" : "success",
          title: { key: key(payload) },
          message: {
            key: "admin.avoInsights.preparationFinishedDescription" as BaseAllKeys,
            args: {
              readyCount: payload.readyCount,
              failedCount: payload.failedCount,
            },
          },
          action: {
            label: { key: "admin.avoInsights.review" as BaseAllKeys },
            href: href(payload.insightId),
          },
        },
      };
    },
    pushNotification: (envelope) => {
      const payload = envelope.payload as Payload;
      return {
        title: { key: key(payload) },
        body: {
          key: "admin.avoInsights.preparationFinishedDescription" as BaseAllKeys,
          args: {
            readyCount: payload.readyCount,
            failedCount: payload.failedCount,
          },
        },
        audience: audience(payload),
        url: href(payload.insightId),
        tag: `avo-preparation-${payload.jobId}`,
      };
    },
  },
};
