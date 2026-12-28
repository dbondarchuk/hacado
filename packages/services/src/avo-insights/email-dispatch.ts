import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInsight,
  InsightExecution,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import { BillingPlanTier } from "@hacado/types/billing";
import type {
  EmailNotificationRequest,
  IServicesContainer,
} from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import {
  teamRolePermissions,
  type TeamRolePermissions,
} from "@hacado/types/users";
import { filterConnectedAppsForUser } from "@hacado/utils/app-access";
import { canUseFeature } from "@hacado/utils/subscription";
import { resolvePlanTierFromOrganization } from "../billing/subscription-entitlements";
import { getDbConnection } from "../database";
import {
  getInsightEmailAction,
  resolveInsightEmailTarget,
} from "./email-materials";
import { matchingBinding, resolveMaterialBinding } from "./material-bindings";
import { AvoInsightsService, insightCollections } from "./service";

/** Recheck at delivery, and claim before contacting a provider so stalled jobs cannot resend blindly. */
export async function claimInsightEmailDispatch(
  organizationId: string,
  services: IServicesContainer,
  email: EmailNotificationRequest,
): Promise<{ shouldSend: boolean; reason?: string; alreadyClaimed?: boolean }> {
  const logger = getLoggerFactory(
    "AvoInsightsEmail",
    organizationId,
  )("claimDispatch");

  const executionId = email.idempotencyKey ?? "";
  logger.debug(
    { event: "function.enter", executionId },
    "Checking insight email dispatch",
  );

  const db = await getDbConnection();
  const executions = db.collection<InsightExecution>(
    insightCollections.executions,
  );

  const execution = await executions.findOne({
    _id: email.idempotencyKey ?? "",
    organizationId,
  });

  if (!execution) {
    logger.warn(
      { executionId, reason: "approval_unavailable" },
      "Insight email dispatch blocked",
    );

    return { shouldSend: false, reason: "Approval record is unavailable" };
  }

  if (execution.dispatchClaimedAt) {
    logger.warn(
      {
        executionId,
        insightId: execution.insightId,
        reason: "already_claimed",
      },
      "Insight email dispatch blocked",
    );

    return {
      shouldSend: false,
      alreadyClaimed: true,
      reason: "An earlier delivery attempt requires reconciliation",
    };
  }

  const insightService = new AvoInsightsService(organizationId, services);
  const [member, org, insight, preparation, settings] = await Promise.all([
    services.teamService.getMemberById(execution.memberId),
    services.organizationService.getOrganization(),
    db
      .collection<AvoInsight>(insightCollections.insights)
      .findOne({ _id: execution.insightId, organizationId }),
    db.collection<InsightPreparation>(insightCollections.preparations).findOne({
      _id: execution.preparationId ?? "",
      organizationId,
      insightId: execution.insightId,
      asset: "email",
      status: "ready",
      revision: execution.revision,
    }),
    insightService.settings(),
  ]);

  const permissions = member
    ? (teamRolePermissions[member.role] as TeamRolePermissions)
    : undefined;

  const eligible =
    member?.status === "active" &&
    (member.role === "owner" || member.role === "admin") &&
    permissions?.communication?.includes("send") &&
    org &&
    (org.feesExempt ||
      ["active", "trialing"].includes(org.polarSubscriptionStatus ?? "")) &&
    (!insight?.feature ||
      canUseFeature(resolvePlanTierFromOrganization(org), insight.feature)) &&
    !!insight &&
    getInsightEmailAction(insight) === "customer-message" &&
    (insight.status === "active" ||
      (insight.status === "resolved" && !!insight.manualResolution)) &&
    settings.enabled &&
    !!preparation &&
    insight.revision === execution.revision &&
    +insight.expiresAt > Date.now();

  if (!eligible) {
    logger.warn(
      {
        executionId,
        insightId: execution.insightId,
        reason: "approval_or_access_changed",
      },
      "Insight email dispatch blocked",
    );

    return {
      shouldSend: false,
      reason:
        "The insight, recipient, approval, or sender access changed before delivery",
    };
  }

  const recipient = await resolveInsightEmailTarget(services, insight);
  if (
    !recipient ||
    email.customerId !== recipient.customerId ||
    email.appointmentId !== recipient.appointment?._id ||
    email.email.to !== recipient.customer.email ||
    !(await insightService.validateMaterialAction(
      insight,
      "email",
      "send-to-target",
    ))
  ) {
    logger.warn(
      {
        executionId,
        insightId: execution.insightId,
        reason: "recipient_or_evidence_changed",
      },
      "Insight email dispatch blocked",
    );

    return {
      shouldSend: false,
      reason: "The insight or recipient changed before delivery",
    };
  }

  if (!Array.isArray(execution.bindings)) {
    logger.warn(
      { executionId, reason: "unsupported_material_approval" },
      "Insight email dispatch blocked",
    );

    return {
      shouldSend: false,
      reason:
        "The material approval uses an unsupported format; review it again",
    };
  }

  const bindingUser = {
    id: member!.userId,
    organizationId,
    memberId: execution.memberId,
    role: member!.role,
    memberStatus: member!.status,
    subscriptionPlanTier:
      resolvePlanTierFromOrganization(org) ?? BillingPlanTier.Free,
    subscriptionStatus: org!.polarSubscriptionStatus ?? "active",
    feesExempt: org!.feesExempt === true,
  } as SessionUser;

  const appBindings = execution.bindings.some((binding) =>
    binding.provider.startsWith("app:"),
  );

  const accessibleAppIds = new Set<string>();
  if (appBindings) {
    const [apps, members] = await Promise.all([
      services.connectedAppsService.getApps(),
      services.teamService.getActiveMembers(),
    ]);

    const owners = new Set(
      members.filter((item) => item.role === "owner").map((item) => item._id),
    );

    const accessible = filterConnectedAppsForUser(
      bindingUser,
      apps.map((app) => ({
        ...app,
        target:
          services.connectedAppsService.getAppMetadata(app.name)?.target ??
          "company",
      })),
      owners,
    );

    for (const app of accessible) accessibleAppIds.add(app._id);
  }

  const access = { user: bindingUser, accessibleAppIds };
  for (const binding of execution.bindings) {
    try {
      const current = await resolveMaterialBinding(
        {
          service: insightService,
          access,
          insight,
          preparation: preparation!,
          customerId: email.customerId,
        },
        binding,
      );

      if (!matchingBinding(binding, current.binding)) {
        logger.warn(
          {
            executionId,
            provider: binding.provider,
            asset: binding.asset,
            reason: "material_changed",
          },
          "Insight email dispatch blocked",
        );

        return {
          shouldSend: false,
          reason: "The linked material changed before delivery",
        };
      }
    } catch (error) {
      logger.error(
        { err: error, executionId, provider: binding.provider },
        "Insight material validation failed before delivery",
      );

      return {
        shouldSend: false,
        reason: "The linked material is no longer available",
      };
    }
  }

  const claim = await executions.updateOne(
    {
      _id: execution._id,
      organizationId,
      dispatchClaimedAt: { $exists: false },
    },
    { $set: { dispatchClaimedAt: new Date() } },
  );

  logger.debug(
    {
      event: "function.return",
      executionId,
      insightId: execution.insightId,
      claimed: !!claim.modifiedCount,
    },
    "Insight email dispatch claim checked",
  );

  return claim.modifiedCount
    ? { shouldSend: true }
    : {
        shouldSend: false,
        alreadyClaimed: true,
        reason: "An earlier delivery attempt requires reconciliation",
      };
}
