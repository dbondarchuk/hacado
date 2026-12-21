"use server";

import { getActor, getServicesContainer, getSession } from "@/app/utils";
import {
  assertCanAccessConnectedApp,
  getOwnerMemberIds,
} from "@/lib/auth/app-access";
import { appStatusUpdateSchema } from "@/lib/auth/app-status-schema";
import { sessionCanInstallApp } from "@/lib/billing/subscription-plan-access";
import { AvailableApps } from "@hacado/app-store";
import { withCatalogTarget } from "@hacado/app-store/utils";
import type { BaseAllKeys } from "@hacado/i18n/keys";

import { getLoggerFactory } from "@hacado/logger";
import { ConnectedAppStatusWithText } from "@hacado/types/apps";
import {
  SensitiveActionError,
  type CriticalAction,
  type SensitiveLevel,
} from "@hacado/types/auth/sensitive-action";
import {
  BookingProviderScope,
  bookingProviderScopes,
  CalendarSourceScope,
  calendarSourceScopes,
  DefaultAppsConfiguration,
  DefaultAppScope,
  defaultAppScopes,
  DefaultAppToInstallScope,
  MeetingUrlProviderScope,
  meetingUrlProviderScopes,
} from "@hacado/types/configuration/apps";
import { BookingConfiguration } from "@hacado/types/configuration/booking";
import type { SessionUser } from "@hacado/types/users";
import {
  canInstallApp,
  canInstallCompanyApps,
  filterConnectedAppsForInstallQuota,
  filterInstallDefaultScopesForUser,
} from "@hacado/utils/app-access";
import { hasPermission } from "@hacado/utils/permissions";

export type SetDefaultAppByScopeResult =
  | { success: true }
  | { success: false; code: "forbidden" | "error"; error?: string }
  | {
      success: false;
      code: "needs_reauth";
      level: SensitiveLevel;
      action: CriticalAction;
      resourceId?: string;
    };

const logger = getLoggerFactory("AppStoreActions");

export const getInstalledApps = async (name: string) => {
  const actionLogger = logger("getInstalledApps");

  actionLogger.debug(
    {
      appName: name,
    },
    "Getting installed apps",
  );

  try {
    const [servicesContainer, session, ownerMemberIds] = await Promise.all([
      getServicesContainer(),
      getSession(),
      getOwnerMemberIds(),
    ]);

    if (!session) {
      throw new Error("Unauthorized");
    }

    const installed =
      await servicesContainer.connectedAppsService.getAppsByApp(name);

    const result = filterConnectedAppsForInstallQuota(
      session.user as SessionUser,
      installed.map(withCatalogTarget),
      ownerMemberIds,
    );

    actionLogger.debug(
      {
        appName: name,
        installedAppsCount: result.length,
      },
      "Installed apps retrieved successfully",
    );

    return result;
  } catch (error) {
    actionLogger.error(
      {
        appName: name,
        error: error instanceof Error ? error.message : String(error),
      },
      "Failed to get installed apps",
    );

    throw error;
  }
};

export const installComplexApp = async (name: string) => {
  const actionLogger = logger("installComplexApp");

  actionLogger.debug(
    {
      appName: name,
    },
    "Installing complex app",
  );

  try {
    const servicesContainer = await getServicesContainer();
    const session = await getSession();
    if (!session) {
      throw new Error("Unauthorized");
    }

    const catalogApp = AvailableApps[name];
    if (
      !catalogApp ||
      !canInstallApp(session.user as SessionUser, catalogApp) ||
      !sessionCanInstallApp(session, name)
    ) {
      throw new Error("subscription_upgrade_required");
    }

    const appId = await servicesContainer.connectedAppsService.createNewApp(
      name,
      session.user.memberId,
    );

    actionLogger.debug(
      {
        appName: name,
        appId,
      },
      "Complex app created, updating status",
    );

    await servicesContainer.connectedAppsService.updateApp(appId, {
      status: "connected",
      statusText: "apps.common.statusText.installed" satisfies BaseAllKeys,
    });

    actionLogger.debug(
      {
        appName: name,
        appId,
        status: "connected",
      },
      "Complex app installed successfully",
    );

    return appId;
  } catch (error) {
    actionLogger.error(
      {
        appName: name,
        error: error instanceof Error ? error.message : String(error),
      },
      "Failed to install complex app",
    );

    throw error;
  }
};

export const setAppStatus = async (
  appId: string,
  status: ConnectedAppStatusWithText,
) => {
  const actionLogger = logger("setAppStatus");

  actionLogger.debug(
    {
      appId,
      status: status.status,
      statusText: status.statusText,
    },
    "Setting app status",
  );

  try {
    const session = await getSession();
    const app = await assertCanAccessConnectedApp(appId, session.user);
    if (
      withCatalogTarget(app).target === "company" &&
      !hasPermission(session.user, "app", "useCompany")
    ) {
      throw new Error("Forbidden");
    }

    const safeStatus = appStatusUpdateSchema.parse(status);
    const servicesContainer = await getServicesContainer();
    const result = await servicesContainer.connectedAppsService.updateApp(
      appId,
      safeStatus,
    );

    actionLogger.debug(
      {
        appId,
        status: status.status,
        statusText: status.statusText,
      },
      "App status updated successfully",
    );

    return result;
  } catch (error) {
    actionLogger.error(
      {
        appId,
        status: status.status,
        statusText: status.statusText,
        error: error instanceof Error ? error.message : String(error),
      },
      "Failed to set app status",
    );

    throw error;
  }
};

const DEFAULT_SCOPE_TO_CONFIG_FIELD: Partial<
  Record<DefaultAppScope, keyof DefaultAppsConfiguration>
> = {
  payment: "paymentAppId",
  "mail-send": "emailSenderAppId",
  "text-message-send": "textMessageSenderAppId",
  "text-message-respond": "textMessageResponderAppId",
};

export const setDefaultAppByScope = async (
  appId: string,
  scopes: DefaultAppToInstallScope[],
): Promise<SetDefaultAppByScopeResult> => {
  const actionLogger = logger("setDefaultAppByScope");
  const [servicesContainer, actor, session] = await Promise.all([
    getServicesContainer(),
    getActor(),
    getSession(),
  ]);

  if (!session?.user) {
    return { success: false, code: "error", error: "Unauthorized" };
  }

  const uniqueScopes = filterInstallDefaultScopesForUser(
    [...new Set(scopes)],
    session.user as SessionUser,
  );

  actionLogger.debug(
    {
      appId,
      scopes: uniqueScopes,
      canInstallCompany: canInstallCompanyApps(session.user as SessionUser),
    },
    "Setting default app by scope",
  );

  if (
    uniqueScopes.some((scope) =>
      calendarSourceScopes.includes(scope as CalendarSourceScope),
    )
  ) {
    actionLogger.debug(
      { appId, scopes: uniqueScopes },
      "Setting calendar source app",
    );

    const user = await servicesContainer.teamService.getMemberById(
      session.user.memberId,
    );

    if (!user) {
      throw new Error("User not found");
    }

    const currentSources = user.calendarSources ?? [];
    if (!currentSources.some((source) => source.appId === appId)) {
      const actor = await getActor();
      await servicesContainer.teamService.updateMemberProfile(
        session.user.memberId,
        {
          calendarSources: [...currentSources, { appId }],
        },
        actor,
      );

      actionLogger.debug(
        { appId, scopes: uniqueScopes },
        "Calendar source app set",
      );
    }
  }

  if (
    uniqueScopes.some((scope) =>
      meetingUrlProviderScopes.includes(scope as MeetingUrlProviderScope),
    )
  ) {
    actionLogger.debug(
      { appId, scopes: uniqueScopes },
      "Setting meeting URL provider app",
    );

    const actor = await getActor();
    await servicesContainer.teamService.updateMemberProfile(
      session.user.memberId,
      { meetingUrlProviderAppId: appId },
      actor,
    );

    actionLogger.debug(
      { appId, scopes: uniqueScopes },
      "Meeting URL provider app set",
    );
  }

  if (
    uniqueScopes.some((scope) =>
      bookingProviderScopes.includes(scope as BookingProviderScope),
    )
  ) {
    actionLogger.debug(
      { appId, scopes: uniqueScopes },
      "Setting booking provider app",
    );

    const currentBooking =
      await servicesContainer.configurationService.getConfiguration("booking");

    const nextBooking: BookingConfiguration = {
      ...(currentBooking as BookingConfiguration),
    };

    let hasBookingChanges = false;

    if (uniqueScopes.includes("schedule")) {
      nextBooking.scheduleAppId = appId;
      hasBookingChanges = true;
    }

    if (uniqueScopes.includes("availability-provider")) {
      nextBooking.availabilityProviderAppId = appId;
      hasBookingChanges = true;
    }

    if (hasBookingChanges) {
      actionLogger.debug(
        { appId, scopes: uniqueScopes },
        "Setting booking provider app",
      );

      await servicesContainer.configurationService.setConfiguration(
        "booking",
        nextBooking,
        actor,
      );
    } else {
      actionLogger.debug(
        { appId, scopes: uniqueScopes },
        "No booking provider app changes",
      );
    }
  }

  const defaultScopes = uniqueScopes.filter((scope) =>
    defaultAppScopes.includes(scope as DefaultAppScope),
  ) as DefaultAppScope[];

  if (defaultScopes.length) {
    actionLogger.debug(
      { appId, scopes: uniqueScopes },
      "Setting default app by scope",
    );

    const currentDefaultApps =
      await servicesContainer.configurationService.getConfiguration(
        "defaultApps",
      );

    const nextDefaultApps: DefaultAppsConfiguration = {
      ...(currentDefaultApps ?? {}),
    };

    for (const scope of defaultScopes) {
      const field = DEFAULT_SCOPE_TO_CONFIG_FIELD[scope];
      if (!field) continue;

      nextDefaultApps[field] = appId;
    }

    if (
      defaultScopes.includes("payment") &&
      currentDefaultApps?.paymentAppId !== nextDefaultApps.paymentAppId
    ) {
      const { assertAndConsumeCritical } = await import(
        "@/lib/auth/sensitive-action"
      );

      const { canManageCriticalIntegrations } = await import(
        "@hacado/utils/sensitive-action-authz"
      );

      if (!canManageCriticalIntegrations(session.user as SessionUser)) {
        return { success: false, code: "forbidden" };
      }

      try {
        await assertAndConsumeCritical({
          action: "payment-default-change",
          resourceId: appId,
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
            resourceId: appId,
          };
        }

        throw error;
      }
    }

    await servicesContainer.configurationService.setConfiguration(
      "defaultApps",
      nextDefaultApps,
      actor,
    );

    actionLogger.debug({ appId, scopes: uniqueScopes }, "Default app set");
  }

  actionLogger.debug(
    { appId, scopes: uniqueScopes },
    "App install targets applied",
  );

  return { success: true };
};
