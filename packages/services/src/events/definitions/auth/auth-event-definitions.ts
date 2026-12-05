import { renderUserEmailTemplate } from "@hacado/email-builder/static";
import { fallbackLanguage, languages, type Language } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { getI18nAsync } from "@hacado/i18n/server";
import type {
  EventDefinition,
  SensitiveGrantRequestedPayload,
} from "@hacado/types/events";
import { SENSITIVE_GRANT_REQUESTED_EVENT_TYPE } from "@hacado/types/events";
import type { EmailNotificationRequest } from "@hacado/types/services";
import { getAdminUrl } from "@hacado/utils/website";

import { dashboardUrls } from "../links";

function purposeLabel(payload: SensitiveGrantRequestedPayload): string {
  if (payload.level === "elevated") {
    return payload.scope ?? "refund";
  }

  return payload.action ?? "critical";
}

export const AUTH_EVENT_DEFINITIONS: Record<string, EventDefinition> = {
  [SENSITIVE_GRANT_REQUESTED_EVENT_TYPE]: {
    type: SENSITIVE_GRANT_REQUESTED_EVENT_TYPE,
    recordActivity: (envelope) => {
      const payload = envelope.payload as SensitiveGrantRequestedPayload;
      const purpose = purposeLabel(payload);

      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "admin.platformEvents.auth.sensitiveGrantRequested.title" satisfies BaseAllKeys,
        },
        description: {
          key: "admin.platformEvents.auth.sensitiveGrantRequested.description" satisfies BaseAllKeys,
          args: {
            actorName: payload.actorName,
            actorEmail: payload.actorEmail,
            level: payload.level,
            purpose,
            resourceId: payload.resourceId ?? "-",
          },
        },
        source: envelope.source,
        severity: payload.level === "critical" ? "warning" : "warning",
        noExpiry: true,
        link: dashboardUrls.activity,
        metadata: {
          level: payload.level,
          action: payload.action,
          scope: payload.scope,
          resourceId: payload.resourceId,
        },
      };
    },
    dashboardNotification: false,
    pushNotification: async (envelope, services) => {
      const payload = envelope.payload as SensitiveGrantRequestedPayload;

      if (payload.level !== "elevated") {
        return null;
      }

      const admins = await services.teamService.getOrganizationAdminContacts();
      const memberIds = admins.map((admin) => admin.memberId);

      if (!memberIds.length) {
        return null;
      }

      const purpose = purposeLabel(payload);

      return {
        title: {
          key: "admin.platformEvents.auth.sensitiveGrantRequested.pushTitle" satisfies BaseAllKeys,
        },
        body: {
          key: "admin.platformEvents.auth.sensitiveGrantRequested.pushBody" satisfies BaseAllKeys,
          args: {
            actorName: payload.actorName,
            purpose,
          },
        },
        url: dashboardUrls.activity,
        tag: SENSITIVE_GRANT_REQUESTED_EVENT_TYPE,
        audience: { memberIds },
      };
    },
    emailNotifications: async (envelope, services) => {
      const payload = envelope.payload as SensitiveGrantRequestedPayload;

      if (payload.level !== "critical") {
        return null;
      }

      const admins = await services.teamService.getOrganizationAdminContacts();

      if (!admins.length) {
        return null;
      }

      const organization = await services.organizationService.getOrganization();
      const organizationLabel =
        organization?.name?.trim() || organization?.slug || "";

      const layoutArgs = {
        config: organizationLabel ? { name: organizationLabel } : {},
      };

      const purpose = purposeLabel(payload);
      const activityUrl = `${getAdminUrl()}${dashboardUrls.activity}`;
      const notifications: EmailNotificationRequest[] = [];

      for (const admin of admins) {
        if (!admin.email) continue;

        const locale: Language = languages.includes(admin.language as Language)
          ? (admin.language as Language)
          : fallbackLanguage;

        const t = await getI18nAsync({ locale });
        const interpolation = {
          organizationName: organizationLabel || "-",
          actorName: payload.actorName,
          actorEmail: payload.actorEmail,
          purpose,
          resourceId: payload.resourceId ?? "-",
          level: payload.level,
        };

        const subject = t(
          "admin.auth.emails.sensitiveGrantRequested.subject" satisfies BaseAllKeys,
          interpolation,
        );

        const body = await renderUserEmailTemplate(
          {
            previewText: t(
              "admin.auth.emails.sensitiveGrantRequested.preview" satisfies BaseAllKeys,
              interpolation,
            ),
            content: [
              {
                type: "title",
                text: t(
                  "admin.auth.emails.sensitiveGrantRequested.title" satisfies BaseAllKeys,
                  interpolation,
                ),
                level: "h2",
              },
              {
                type: "text",
                text: t(
                  "admin.auth.emails.sensitiveGrantRequested.body" satisfies BaseAllKeys,
                  interpolation,
                ),
              },
              {
                type: "button",
                button: {
                  text: t(
                    "admin.auth.emails.sensitiveGrantRequested.button" satisfies BaseAllKeys,
                  ),
                  url: activityUrl,
                },
              },
            ],
          },
          layoutArgs,
        );

        notifications.push({
          email: {
            to: admin.email,
            subject,
            body,
          },
          handledBy: {
            key: "admin.auth.emails.sensitiveGrantRequested.handledBy" satisfies BaseAllKeys,
            args: { purpose },
          },
          participantType: "member",
          memberId: admin.memberId,
        });
      }

      return notifications.length ? notifications : null;
    },
    smsNotifications: false,
  },
};
