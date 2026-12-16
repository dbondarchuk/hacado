import type {
  InsightAccess,
  InsightExecution,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import type { EmailCommunicationDraft } from "@hacado/types/communication";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";
import {
  getAppointmentPaymentInformation,
  getArguments,
} from "@hacado/utils/get-arguments";
import { hasPermission } from "@hacado/utils/permissions";
import { getAdminUrl, getWebsiteUrl } from "@hacado/utils/website";
import { getDbConnection } from "../database";
import { getInsightEmailAction } from "./email-materials";
import { runInsightExecution } from "./execution";
import { AvoInsightsService, insightCollections, insightId } from "./service";

/** An edited draft still needs a current, organization-scoped insight approval. */
export async function queueInsightEmail(
  service: AvoInsightsService,
  access: InsightAccess,
  input: {
    preparationId: string;
    revision: string;
    message: EmailCommunicationDraft;
  },
): Promise<InsightExecution> {
  if (!hasPermission(access.user, "communication", "send"))
    throw new Error("Forbidden");

  const message = sendEmailCommunicationRequestSchema.parse(input.message);
  const db = await getDbConnection();
  const preparation = await db
    .collection<InsightPreparation>(insightCollections.preparations)
    .findOne({
      _id: input.preparationId,
      organizationId: service.organizationId,
      asset: "email",
      status: "ready",
    });

  if (!preparation) throw new Error("Prepared email not found");

  const insight = await service.get(preparation.insightId, access, true);
  if (
    insight.revision !== input.revision ||
    preparation.revision !== insight.revision
  )
    throw new Error("Insight changed; review the current evidence");

  if (getInsightEmailAction(insight) !== "customer-message")
    throw new Error("This email is intended to create a reusable template");

  if (!(await service.allowedAssets(insight, access)).includes("email"))
    throw new Error("Email preparation is no longer accessible");

  const services = service.services;
  const appointment = await services.bookingService.getAppointment(
    String(insightFactValue(insight.facts.appointmentId)),
  );

  const balance =
    appointment && getAppointmentPaymentInformation(appointment).amountLeft;

  if (
    !appointment ||
    appointment.status !== "confirmed" ||
    appointment.customer.isDeleted ||
    !appointment.customer.email?.trim() ||
    appointment.customerId !== insightFactValue(insight.facts.customerId) ||
    typeof balance !== "number" ||
    !Number.isFinite(balance) ||
    balance <= 0 ||
    balance !== insightFactValue(insight.facts.balance)
  )
    throw new Error(
      "The balance or recipient changed; refresh and review the insight",
    );

  const [config, org, member] = await Promise.all([
    services.configurationService.getConfigurations(
      "booking",
      "general",
      "brand",
      "social",
      "styling",
    ),
    services.organizationService.getOrganization(),
    services.teamService.getMemberById(access.user.memberId),
  ]);

  if (!org) throw new Error("Organization not found");

  const args = getArguments({
    appointment,
    customer: appointment.customer,
    config,
    locale: config.brand.language,
    adminUrl: getAdminUrl(),
    websiteUrl: getWebsiteUrl(org),
    user: member ?? undefined,
  });

  const { renderResolvedEmailTemplate } = await import(
    "../templates/resolve-email-template"
  );

  const email = await renderResolvedEmailTemplate(
    { subject: message.subject, value: message.content },
    args,
    config.styling,
  );

  const execution: InsightExecution = {
    _id: insightId(
      service.organizationId,
      insight._id,
      `send-email:${preparation._id}`,
    ),
    organizationId: service.organizationId,
    insightId: insight._id,
    preparationId: preparation._id,
    revision: insight.revision,
    memberId: access.user.memberId,
    status: "executing",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  return runInsightExecution(
    db.collection<InsightExecution>(insightCollections.executions),
    execution,
    async () => {
      await services.notificationService.sendEmail({
        email: { ...email, to: appointment.customer.email },
        idempotencyKey: execution._id,
        retryPolicy: "no-automatic-retry",
        handledBy: "apps.communications.handledBy.appointment",
        participantType: "customer",
        appointmentId: appointment._id,
        customerId: appointment.customerId,
        memberId: access.user.memberId,
      });
    },
  );
}
