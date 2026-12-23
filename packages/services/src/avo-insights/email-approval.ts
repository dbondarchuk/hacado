import type { BaseAllKeys } from "@hacado/i18n/keys";
import { getLoggerFactory } from "@hacado/logger";
import type {
  InsightAccess,
  InsightEmailDestination,
  InsightExecution,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import type { EmailCommunicationDraft } from "@hacado/types/communication";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";
import { formatArguments } from "@hacado/utils/format-arguments";
import { getArguments } from "@hacado/utils/get-arguments";
import { hasPermission } from "@hacado/utils/permissions";
import { getAdminUrl, getWebsiteUrl } from "@hacado/utils/website";
import { getDbConnection } from "../database";
import {
  findInsightDestination,
  requiresInsightTemplateVariable,
  sameDestinationArguments,
  usesInsightTemplateVariable,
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
    reviewedDestinations?: InsightEmailDestination[];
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

  const allowed = new Set(await service.allowedAssets(insight, access));
  const variables = new Map<string, Set<string>>();
  for (const material of await service.materialDefinitions(access, insight)) {
    if (!allowed.has(material.asset) || !material.destinationVariable) continue;

    const roots = [
      material.destinationVariable,
      ...(material.destinationArgumentRoots ?? []),
    ];

    if (
      !roots.some((root) =>
        usesInsightTemplateVariable([message.subject, message.content], root),
      )
    ) {
      continue;
    }

    const existing =
      variables.get(material.destinationVariable) ?? new Set<string>();

    roots.forEach((root) => existing.add(root));
    variables.set(material.destinationVariable, existing);
  }

  const destinations = [];
  for (const [variable, roots] of variables) {
    const destination = await findInsightDestination(
      services,
      insight,
      service.iteratePreparations(insight._id, access),
      new Set([variable]),
    );

    if (!destination) {
      if (
        [...roots].some((root) =>
          requiresInsightTemplateVariable(
            [message.subject, message.content],
            root,
            variable,
          ),
        )
      ) {
        throw new Error(
          `Create the linked material for {{${variable}}} before sending`,
        );
      }

      continue;
    }

    const reviewed = input.reviewedDestinations?.find(
      (item) => item.variable === variable,
    );

    if (
      !reviewed ||
      reviewed.appId !== destination.appId ||
      reviewed.asset !== destination.asset ||
      reviewed.savedId !== destination.savedId ||
      reviewed.url !== destination.url ||
      !sameDestinationArguments(
        reviewed.templateArguments,
        destination.templateArguments,
      )
    ) {
      throw new Error("The linked material changed; reopen the email draft");
    }

    destinations.push(destination);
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

  const websiteUrl = getWebsiteUrl(org);
  const manageLink =
    await services.pagesService.findManageAppointmentUrl(websiteUrl);

  const args = getArguments({
    appointment: appointment ?? undefined,
    customer,
    config,
    locale: config.brand.language,
    adminUrl: getAdminUrl(),
    websiteUrl,
    user: member ?? undefined,
    additionalProperties: {
      manageLink,
      ...("giftCard" in resolved && resolved.giftCard
        ? { giftCard: resolved.giftCard }
        : {}),
    },
  });

  for (const destination of destinations) {
    const extras = formatArguments(
      {
        ...destination.templateArguments,
        [destination.variable]: destination.url,
      },
      config.brand.language,
      config.general.currency,
      config.general.country,
      config.general.timeZone,
    );

    if (Object.keys(extras).some((key) => Object.hasOwn(args, key))) {
      throw new Error(
        "A material template variable conflicts with existing email arguments",
      );
    }

    Object.assign(args, extras);
  }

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
    ...(destinations.length
      ? {
          destinations: destinations.map(
            ({ appId, asset, savedId, url, variable, templateArguments }) => ({
              appId,
              asset,
              savedId,
              url,
              variable,
              ...(templateArguments ? { templateArguments } : {}),
            }),
          ),
        }
      : {}),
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
