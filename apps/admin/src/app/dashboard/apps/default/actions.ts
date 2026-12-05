"use server";

import { getActor, getServicesContainer, getSession } from "@/app/utils";
import { notifyOwnersAdminsPaymentDestinationChange } from "@/lib/auth/payment-destination-alert";
import {
  assertAndConsumeCritical,
  getSensitiveSessionContext,
} from "@/lib/auth/sensitive-action";
import { getLoggerFactory } from "@hacado/logger";
import {
  SensitiveActionError,
  type CriticalAction,
} from "@hacado/types/auth/sensitive-action";
import { DefaultAppsConfiguration } from "@hacado/types/configuration/apps";
import { canManageCriticalIntegrations } from "@hacado/utils/sensitive-action-authz";

const logger = getLoggerFactory("DefaultAppsActions");

export type UpdateDefaultAppsResult =
  | { success: true }
  | {
      success: false;
      code: "needs_reauth";
      level: "critical";
      action: CriticalAction;
      resourceId?: string;
    }
  | { success: false; code: "forbidden" | "error"; error?: string };

export async function updateDefaultAppsConfiguration(
  data: DefaultAppsConfiguration,
): Promise<UpdateDefaultAppsResult> {
  const actionLogger = logger("updateDefaultAppsConfiguration");
  const servicesContainer = await getServicesContainer();
  actionLogger.debug(
    {
      defaultAppsCount: Object.keys(data).length,
      defaultApps: Object.keys(data),
    },
    "Updating default apps configuration",
  );

  try {
    const session = await getSession();
    const previous =
      await servicesContainer.configurationService.getConfiguration(
        "defaultApps",
      );

    const paymentChanged =
      (previous?.paymentAppId || null) !== (data.paymentAppId || null);

    if (paymentChanged) {
      if (!canManageCriticalIntegrations(session.user)) {
        return { success: false, code: "forbidden" };
      }

      try {
        await assertAndConsumeCritical({
          action: "payment-default-change",
          resourceId: data.paymentAppId || previous?.paymentAppId || undefined,
        });
      } catch (error) {
        if (
          error instanceof SensitiveActionError &&
          error.code === "needs_reauth"
        ) {
          return {
            success: false,
            code: "needs_reauth",
            level: "critical",
            action: "payment-default-change",
            resourceId:
              data.paymentAppId || previous?.paymentAppId || undefined,
          };
        }

        throw error;
      }
    }

    const source = await getActor();
    await servicesContainer.configurationService.setConfiguration(
      "defaultApps",
      data,
      source,
    );

    if (paymentChanged) {
      try {
        const ctx = await getSensitiveSessionContext();
        const paymentAppId =
          data.paymentAppId || previous?.paymentAppId || undefined;

        const appName = paymentAppId
          ? await servicesContainer.connectedAppsService
              .getApp(paymentAppId)
              .then((app) => app.name)
              .catch(() => paymentAppId)
          : "none";

        await notifyOwnersAdminsPaymentDestinationChange({
          organizationId: ctx.organizationId,
          organizationName: session.user.organizationName,
          action: "payment-default-change",
          appName,
          actorName: session.user.name,
          actorEmail: session.user.email,
          ip: ctx.ip,
        });
      } catch (notifyError) {
        actionLogger.warn(
          { err: notifyError },
          "Failed to send payment destination alert",
        );
      }
    }

    actionLogger.debug(
      {
        defaultAppsCount: Object.keys(data).length,
        defaultApps: Object.keys(data),
      },
      "Default apps configuration updated successfully",
    );

    return { success: true };
  } catch (error) {
    actionLogger.error(
      {
        defaultAppsCount: Object.keys(data).length,
        defaultApps: Object.keys(data),
        error: error instanceof Error ? error.message : String(error),
      },
      "Failed to update default apps configuration",
    );

    if (error instanceof SensitiveActionError) {
      if (error.code === "needs_reauth") {
        return {
          success: false,
          code: "needs_reauth",
          level: "critical",
          action: error.action || "payment-default-change",
          resourceId: undefined,
        };
      }

      if (error.code === "forbidden") {
        return { success: false, code: "forbidden" };
      }
    }

    return {
      success: false,
      code: "error",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
