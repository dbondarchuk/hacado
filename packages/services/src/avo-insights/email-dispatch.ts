import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInsight,
  InsightExecution,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import type {
  EmailNotificationRequest,
  IServicesContainer,
} from "@hacado/types/services";
import {
  teamRolePermissions,
  type TeamRolePermissions,
} from "@hacado/types/users";
import { canUseFeature } from "@hacado/utils/subscription";
import { resolvePlanTierFromOrganization } from "../billing/subscription-entitlements";
import { getDbConnection } from "../database";
import {
  resolveInsightDestination,
  sameDestinationArguments,
} from "./destinations";
import {
  getInsightEmailAction,
  resolveInsightEmailTarget,
} from "./email-materials";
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

  for (const destination of execution.destinations ?? []) {
    logger.debug(
      { executionId, appId: destination.appId },
      "Rechecking insight destination before delivery",
    );

    try {
      const current = await resolveInsightDestination(
        services,
        insight,
        destination,
      );

      if (
        current.url !== destination.url ||
        current.variable !== destination.variable ||
        !sameDestinationArguments(
          current.templateArguments,
          destination.templateArguments,
        )
      ) {
        logger.warn(
          { executionId, reason: "destination_changed" },
          "Insight email dispatch blocked",
        );

        return {
          shouldSend: false,
          reason: "The linked material changed before delivery",
        };
      }
    } catch (error) {
      logger.error(
        { err: error, executionId },
        "Insight destination validation failed before delivery",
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
