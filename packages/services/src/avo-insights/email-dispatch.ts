import type {
  AvoInsight,
  InsightExecution,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import type {
  EmailNotificationRequest,
  IServicesContainer,
} from "@hacado/types/services";
import {
  teamRolePermissions,
  type TeamRolePermissions,
} from "@hacado/types/users";
import { getAppointmentPaymentInformation } from "@hacado/utils/get-arguments";
import { canUseFeature } from "@hacado/utils/subscription";
import { resolvePlanTierFromOrganization } from "../billing/subscription-entitlements";
import { getDbConnection } from "../database";
import { AvoInsightsService, insightCollections } from "./service";

/** Recheck at delivery, and claim before contacting a provider so stalled jobs cannot resend blindly. */
export async function claimInsightEmailDispatch(
  organizationId: string,
  services: IServicesContainer,
  email: EmailNotificationRequest,
): Promise<{ shouldSend: boolean; reason?: string; alreadyClaimed?: boolean }> {
  const db = await getDbConnection();
  const executions = db.collection<InsightExecution>(
    insightCollections.executions,
  );

  const execution = await executions.findOne({
    _id: email.idempotencyKey ?? "",
    organizationId,
  });

  if (!execution)
    return { shouldSend: false, reason: "Approval record is unavailable" };

  if (execution.dispatchClaimedAt)
    return {
      shouldSend: false,
      alreadyClaimed: true,
      reason: "An earlier delivery attempt requires reconciliation",
    };

  const [member, org, insight, appointment, preparation, settings] =
    await Promise.all([
      services.teamService.getMemberById(execution.memberId),
      services.organizationService.getOrganization(),
      db
        .collection<AvoInsight>(insightCollections.insights)
        .findOne({ _id: execution.insightId, organizationId }),
      email.appointmentId
        ? services.bookingService.getAppointment(email.appointmentId)
        : null,
      db
        .collection<InsightPreparation>(insightCollections.preparations)
        .findOne({
          _id: execution.preparationId ?? "",
          organizationId,
          insightId: execution.insightId,
          asset: "email",
          status: "ready",
          revision: execution.revision,
        }),
      new AvoInsightsService(organizationId, services).settings(),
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
    canUseFeature(resolvePlanTierFromOrganization(org), "payments") &&
    insight?.detectorId === "unpaid" &&
    (insight.status === "active" ||
      (insight.status === "resolved" && !!insight.manualResolution)) &&
    settings.enabled &&
    !!preparation &&
    insight.revision === execution.revision &&
    +insight.expiresAt > Date.now() &&
    appointment?.status === "confirmed" &&
    appointment._id === insightFactValue(insight.facts.appointmentId) &&
    appointment.customerId === insightFactValue(insight.facts.customerId) &&
    !appointment.customer.isDeleted &&
    appointment.customer.email === email.email.to &&
    getAppointmentPaymentInformation(appointment).amountLeft > 0 &&
    getAppointmentPaymentInformation(appointment).amountLeft ===
      insightFactValue(insight.facts.balance);

  if (!eligible)
    return {
      shouldSend: false,
      reason:
        "The balance, recipient, approval, or sender access changed before delivery",
    };

  const claim = await executions.updateOne(
    {
      _id: execution._id,
      organizationId,
      dispatchClaimedAt: { $exists: false },
    },
    { $set: { dispatchClaimedAt: new Date() } },
  );

  return claim.modifiedCount
    ? { shouldSend: true }
    : {
        shouldSend: false,
        alreadyClaimed: true,
        reason: "An earlier delivery attempt requires reconciliation",
      };
}
