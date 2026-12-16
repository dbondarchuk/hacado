import { getLoggerFactory } from "@hacado/logger";
import {
  AvoInsightsService,
  InsightPreparationRejectedError,
} from "@hacado/services/avo-insights";
import { resolvePlanTierFromOrganization } from "@hacado/services/billing";
import type { InsightAccess } from "@hacado/types/avo-insights";
import {
  BillingPlanTier,
  getMinimumPlanTierForApp,
  meetsMinimumPlanTier,
} from "@hacado/types/billing";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { canUseAvoInsights } from "@hacado/utils/permissions";
import { getAccessibleConnectedApps } from "./app-access";

/** Background jobs provide a persisted actor; membership and billing are always reloaded. */
export async function getInsightAccessForUser(
  sessionUser: SessionUser,
  services: IServicesContainer,
) {
  const logger = getLoggerFactory(
    "AvoInsightAccess",
    sessionUser?.organizationId,
  )("getInsightAccessForUser");

  logger.debug({ event: "function.enter" }, "Checking insight access");
  if (!sessionUser?.organizationId || sessionUser.memberStatus !== "active") {
    logger.warn({ reason: "inactive_session" }, "Insight access rejected");
    throw new InsightPreparationRejectedError("Unauthorized");
  }

  const [member, org] = await Promise.all([
    services.teamService.getMemberById(sessionUser.memberId),
    services.organizationService.getOrganization(),
  ]);

  if (
    !member ||
    member.status !== "active" ||
    member.userId !== sessionUser.id ||
    member.organizationId !== sessionUser.organizationId ||
    !org
  ) {
    logger.warn(
      { reason: "membership_or_organization_unavailable" },
      "Insight access rejected",
    );

    throw new InsightPreparationRejectedError("Unauthorized");
  }

  const user = {
    ...sessionUser,
    role: member.role,
    memberRole: member.role,
    memberStatus: member.status,
    subscriptionPlanTier:
      resolvePlanTierFromOrganization(org) ?? BillingPlanTier.Free,
    subscriptionStatus:
      org.polarSubscriptionStatus ?? sessionUser.subscriptionStatus,
    feesExempt: org.feesExempt === true,
  };

  if (!canUseAvoInsights(user)) {
    logger.warn(
      { reason: "permission_or_subscription" },
      "Insight access rejected",
    );

    throw new InsightPreparationRejectedError("Forbidden");
  }

  const apps = (await getAccessibleConnectedApps(services, user)).filter(
    (a) =>
      a.status === "connected" &&
      meetsMinimumPlanTier(
        user.subscriptionPlanTier,
        getMinimumPlanTierForApp(
          services.connectedAppsService.getAppMetadata(a.name),
        ),
      ),
  );

  const access: InsightAccess = {
    user,
    accessibleAppIds: new Set(apps.map((a) => a._id)),
  };

  logger.debug(
    { event: "function.return", accessibleAppCount: apps.length },
    "Insight access granted",
  );

  return {
    services,
    access,
    apps,
    service: new AvoInsightsService(user.organizationId, services),
  };
}
