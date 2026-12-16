import type { BaseAllKeys } from "@hacado/i18n/keys";
import { getLoggerFactory } from "@hacado/logger";
import type {
  InsightAccess,
  InsightExecution,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import type { EmailCommunicationDraft } from "@hacado/types/communication";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";
import { getArguments } from "@hacado/utils/get-arguments";
import { hasPermission } from "@hacado/utils/permissions";
import { getAdminUrl, getWebsiteUrl } from "@hacado/utils/website";
import { getDbConnection } from "../database";
import {
  destinationReference,
  resolveInsightDestination,
} from "./destinations";
import {
  getInsightEmailAction,
  resolveInsightEmailTarget,
} from "./email-materials";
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
  const logger = getLoggerFactory(
    "AvoInsightsEmail",
    service.organizationId,
  )("queue");

  logger.debug(
    { event: "function.enter", preparationId: input.preparationId },
    "Insight email approval requested",
  );

  if (!hasPermission(access.user, "communication", "send")) {
    logger.warn(
      { preparationId: input.preparationId, reason: "permission_denied" },
      "Insight email approval rejected",
    );

    throw new Error("Forbidden");
  }

  const message = sendEmailCommunicationRequestSchema.parse(input.message);
  logger.debug(
    { preparationId: input.preparationId, stage: "connect_database" },
    "Opening insight email preparations",
  );

  const db = await getDbConnection();
  logger.debug(
    { preparationId: input.preparationId, stage: "load_preparation" },
    "Loading insight email preparation",
  );

  const preparation = await db
    .collection<InsightPreparation>(insightCollections.preparations)
    .findOne({
      _id: input.preparationId,
      organizationId: service.organizationId,
      asset: "email",
      status: "ready",
    });

  if (!preparation) {
    logger.warn(
      { preparationId: input.preparationId, reason: "preparation_unavailable" },
      "Insight email approval rejected",
    );

    throw new Error("Prepared email not found");
  }

  logger.debug(
    {
      preparationId: input.preparationId,
      insightId: preparation.insightId,
      stage: "revalidate_insight",
    },
    "Revalidating insight email",
  );

  const insight = await service.get(preparation.insightId, access, true);
  if (
    insight.revision !== input.revision ||
    preparation.revision !== insight.revision
  ) {
    logger.warn(
      {
        preparationId: input.preparationId,
        insightId: insight._id,
        reason: "revision_changed",
      },
      "Insight email approval rejected",
    );

    throw new Error("Insight changed; review the current evidence");
  }

  if (getInsightEmailAction(insight) !== "customer-message") {
    logger.warn(
      {
        preparationId: input.preparationId,
        insightId: insight._id,
        reason: "template_only",
      },
      "Insight email approval rejected",
    );

    throw new Error("This email is intended to create a reusable template");
  }

  if (!(await service.allowedAssets(insight, access)).includes("email")) {
    logger.warn(
      {
        preparationId: input.preparationId,
        insightId: insight._id,
        reason: "asset_unavailable",
      },
      "Insight email approval rejected",
    );

    throw new Error("Email preparation is no longer accessible");
  }

  const services = service.services;
  logger.debug(
    {
      preparationId: input.preparationId,
      insightId: insight._id,
      stage: "resolve_recipient",
    },
    "Checking insight email recipient and evidence",
  );

  const resolved = await resolveInsightEmailTarget(services, insight);
  if (
    !resolved ||
    !(await service.validateMaterialAction(insight, "email", "send-to-target"))
  ) {
    logger.warn(
      {
        preparationId: input.preparationId,
        insightId: insight._id,
        reason: "target_or_evidence_changed",
      },
      "Insight email approval rejected",
    );

    throw new Error(
      "The insight, recipient, balance or booking changed; refresh and review the insight",
    );
  }

  const { appointment, customer, customerId } = resolved;

  logger.debug(
    { insightId: insight._id, stage: "resolve_destination" },
    "Checking linked insight material",
  );

  const reference = destinationReference(message.content);
  let usedDestination;
  if (reference) {
    const materials = await service.preparations(insight._id, access);
    if (
      !materials.some(
        (p) =>
          p.asset === reference.asset &&
          p.revision === insight.revision &&
          p.status === "ready" &&
          p.result?.id === reference.savedId &&
          p.result.data?.appId === reference.appId,
      )
    ) {
      logger.warn(
        { insightId: insight._id, appId: reference.appId },
        "Insight email destination is unavailable",
      );

      throw new Error(
        "The linked material is no longer accessible; reopen the email draft",
      );
    }

    usedDestination = await resolveInsightDestination(
      services,
      insight,
      reference,
    );

    if (!JSON.stringify(message.content).includes(usedDestination.url)) {
      logger.warn(
        { insightId: insight._id, appId: reference.appId },
        "Insight email destination changed",
      );

      throw new Error("The linked destination changed; reopen the email draft");
    }
  }

  logger.debug(
    { insightId: insight._id, stage: "load_template_context" },
    "Loading insight email configuration",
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

  if (!org) {
    logger.error(
      { insightId: insight._id, reason: "organization_unavailable" },
      "Insight email approval failed",
    );

    throw new Error("Organization not found");
  }

  const args = getArguments({
    appointment: appointment ?? undefined,
    customer,
    config,
    locale: config.brand.language,
    adminUrl: getAdminUrl(),
    websiteUrl: getWebsiteUrl(org),
    user: member ?? undefined,
  });

  const { renderResolvedEmailTemplate } = await import(
    "../templates/resolve-email-template"
  );

  logger.debug(
    {
      insightId: insight._id,
      preparationId: preparation._id,
      stage: "render_email",
    },
    "Rendering approved insight email",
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
    ...(usedDestination ? { destination: usedDestination } : {}),
    revision: insight.revision,
    memberId: access.user.memberId,
    status: "executing",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  logger.debug(
    {
      insightId: insight._id,
      preparationId: preparation._id,
      executionId: execution._id,
    },
    "Insight email approval validated",
  );

  return runInsightExecution(
    db.collection<InsightExecution>(insightCollections.executions),
    execution,
    async () => {
      logger.debug(
        {
          insightId: insight._id,
          executionId: execution._id,
          stage: "queue_email",
        },
        "Queueing approved insight email",
      );

      await services.notificationService.sendEmail({
        email: { ...email, to: customer.email! },
        idempotencyKey: execution._id,
        retryPolicy: "no-automatic-retry",
        handledBy: appointment
          ? ("apps.communications.handledBy.appointment" satisfies BaseAllKeys)
          : ("apps.communications.handledBy.customer" satisfies BaseAllKeys),
        participantType: "customer",
        appointmentId: appointment?._id,
        customerId,
        memberId: access.user.memberId,
      });
    },
  );
}
