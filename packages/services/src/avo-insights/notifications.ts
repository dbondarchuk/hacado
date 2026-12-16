import { getLoggerFactory } from "@hacado/logger";
import type { AvoInsight } from "@hacado/types/avo-insights";
import {
  BillingPlanTier,
  getMinimumPlanTierForApp,
  meetsMinimumPlanTier,
} from "@hacado/types/billing";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { filterConnectedAppsForUser } from "@hacado/utils/app-access";
import { resolvePlanTierFromOrganization } from "../billing/subscription-entitlements";
import { getDbConnection } from "../database";
import {
  AvoInsightsService,
  canReadInsight,
  insightCollections,
} from "./service";

/** Resolve recipients at delivery time, including personal-app access and current entitlements. */
export async function detectedInsightNotificationContext(
  services: IServicesContainer,
  organizationId: string,
  insightId: string,
) {
  const logger = getLoggerFactory(
    "AvoInsightsNotification",
    organizationId,
  )("detectedContext");

  logger.debug(
    { event: "function.enter", insightId },
    "Resolving insight notification audience",
  );

  const insight = await (await getDbConnection())
    .collection<AvoInsight>(insightCollections.insights)
    .findOne({
      _id: insightId,
      organizationId,
      status: "active",
      expiresAt: { $gt: new Date() },
    });

  if (
    !insight ||
    !(await new AvoInsightsService(organizationId, services).settings()).enabled
  ) {
    logger.debug(
      {
        event: "function.return",
        insightId,
        reason: "unavailable_or_disabled",
      },
      "Insight notification skipped",
    );

    return null;
  }

  const [org, members, installed] = await Promise.all([
    services.organizationService.getOrganization(),
    services.teamService.getActiveMembers(),
    services.connectedAppsService.getApps(),
  ]);

  if (!org) {
    logger.debug(
      {
        event: "function.return",
        insightId,
        reason: "organization_unavailable",
      },
      "Insight notification skipped",
    );

    return null;
  }

  const plan = resolvePlanTierFromOrganization(org) ?? BillingPlanTier.Free;
  const apps = installed
    .filter(
      (app) =>
        app.status === "connected" &&
        meetsMinimumPlanTier(
          plan,
          getMinimumPlanTierForApp(
            services.connectedAppsService.getAppMetadata(app.name),
          ),
        ),
    )
    .map((app) => ({
      ...app,
      target:
        services.connectedAppsService.getAppMetadata(app.name)?.target ??
        "company",
    }));

  const owners = new Set(
    members
      .filter((member) => member.role === "owner")
      .map((member) => member._id),
  );

  const memberIds = members
    .filter((member) => {
      const user = {
        organizationId,
        memberId: member._id,
        memberStatus: member.status,
        role: member.role,
        subscriptionStatus: org.polarSubscriptionStatus,
        subscriptionPlanTier: plan,
        feesExempt: org.feesExempt === true,
      } as SessionUser;

      return canReadInsight(insight, {
        user,
        accessibleAppIds: new Set(
          filterConnectedAppsForUser(user, apps, owners).map((app) => app._id),
        ),
      });
    })
    .map((member) => member._id);

  if (!memberIds.length) {
    logger.debug(
      { event: "function.return", insightId, reason: "no_recipients" },
      "Insight notification skipped",
    );

    return null;
  }

  logger.debug(
    {
      event: "function.return",
      insightId,
      detectorId: insight.detectorId,
      recipientCount: memberIds.length,
    },
    "Insight notification audience resolved",
  );

  return {
    insight,
    audience: {
      memberIds,
      requiredPermissions: [
        { resource: "settings" as const, action: "update" as const },
        ...insight.permissions,
      ],
    },
  };
}
