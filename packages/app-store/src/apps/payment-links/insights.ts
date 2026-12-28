import { getLoggerFactory } from "@hacado/logger";
import type {
  ConnectedAppData,
  IAvoInsightMaterialProvider,
  IPaymentLinkProvider,
} from "@hacado/types/apps";
import type {
  AppInsightMaterialDefinition,
  InsightCandidate,
} from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import type { IServicesContainer } from "@hacado/types/services";
import { round2 } from "@hacado/utils/currency";
import { getAppointmentPaymentInformation } from "@hacado/utils/get-arguments";
import { getWebsiteUrl } from "@hacado/utils/website";
import { randomBytes } from "node:crypto";

export function paymentLinkInsightMaterials(
  app: ConnectedAppData,
): AppInsightMaterialDefinition[] {
  return [
    {
      asset: `app:${app._id}:payment-link`,
      bindingArgumentRoots: ["paymentLink", "payment"],
      bindingGuardRoot: "paymentLink",
      bindingLinkRoot: "paymentLink",
      label: "app_payment-links_admin.insights.material",
      feature: "payments",
      permissions: [
        { resource: "billing", action: "manage" },
        { resource: "appointment", action: "update" },
        { resource: "customer", action: "read" },
      ],
    },
  ];
}

export function supportsPaymentLinkInsight(insight: InsightCandidate) {
  const balance = insightFactValue(insight.facts.balance);
  return (
    typeof insightFactValue(insight.facts.appointmentId) === "string" &&
    typeof balance === "number" &&
    Number.isFinite(balance) &&
    balance > 0
  );
}

export async function paymentLinkDraft(
  services: IServicesContainer,
  insight: InsightCandidate,
) {
  const logger = getLoggerFactory("AvoPaymentLinkInsight")("draft");
  const reject = (reason: string, message: string): never => {
    logger.warn(
      { detectorId: insight.detectorId, reason },
      "Payment link insight rejected",
    );

    throw new Error(message);
  };

  logger.debug(
    { event: "function.enter", detectorId: insight.detectorId },
    "Preparing payment link insight",
  );

  if (!supportsPaymentLinkInsight(insight)) {
    reject(
      "unsupported_insight",
      "This insight does not identify an outstanding appointment balance",
    );
  }

  const appointmentId = String(insightFactValue(insight.facts.appointmentId));
  logger.debug(
    { appointmentId },
    "Loading appointment for payment link insight",
  );

  const appointment =
    await services.bookingService.getAppointment(appointmentId);

  const expectedCustomer = insightFactValue(insight.facts.customerId);
  if (
    !appointment ||
    appointment.status !== "confirmed" ||
    appointment.packageUsage ||
    (expectedCustomer && appointment.customerId !== expectedCustomer) ||
    appointment.customer?.isDeleted
  ) {
    return reject(
      "appointment_ineligible",
      "This appointment is no longer eligible for a payment link",
    );
  }

  const amount = round2(
    getAppointmentPaymentInformation(appointment).amountLeft,
  );

  if (!Number.isFinite(amount) || amount <= 0) {
    reject("no_balance", "This appointment has no outstanding balance");
  }

  if (amount !== round2(Number(insightFactValue(insight.facts.balance)))) {
    reject(
      "balance_changed",
      "The balance changed; refresh the insight before creating a payment link",
    );
  }

  logger.debug(
    { appointmentId },
    "Loading default payment processor configuration",
  );

  const defaults =
    await services.configurationService.getConfiguration("defaultApps");

  if (!defaults?.paymentAppId) {
    return reject(
      "processor_not_configured",
      "Configure a default payment processor before creating a payment link",
    );
  }

  logger.debug(
    { appId: defaults.paymentAppId },
    "Loading payment processor for insight",
  );

  const processor = await services.connectedAppsService.getApp(
    defaults.paymentAppId,
  );

  if (!processor || processor.status !== "connected") {
    reject(
      "processor_unavailable",
      "The default payment processor is unavailable",
    );
  }

  return {
    appointmentId,
    customerId: appointment.customerId,
    customerName: appointment.customer.name,
    amount,
  };
}

export async function savePaymentLinkInsight(
  services: IServicesContainer,
  provider: IPaymentLinkProvider,
  app: ConnectedAppData,
  data: Record<string, unknown>,
  context: Parameters<IAvoInsightMaterialProvider["saveInsightMaterial"]>[3],
) {
  const logger = getLoggerFactory(
    "AvoPaymentLinkInsight",
    app.organizationId,
  )("save");

  logger.debug(
    { event: "function.enter", appId: app._id },
    "Saving insight payment link",
  );

  if (!context) {
    logger.warn(
      { appId: app._id, reason: "context_missing" },
      "Payment link insight rejected",
    );

    throw new Error("Insight action context is required");
  }

  logger.debug({ appId: app._id }, "Revalidating payment link draft");
  const draft = await paymentLinkDraft(services, context.insight);
  if (
    draft.appointmentId !== data.appointmentId ||
    draft.customerId !== data.customerId ||
    draft.amount !== data.amount
  ) {
    logger.warn(
      { appId: app._id, reason: "draft_changed" },
      "Payment link insight rejected",
    );

    throw new Error("The balance changed; prepare this material again");
  }

  logger.debug(
    { appId: app._id, appointmentId: draft.appointmentId },
    "Checking existing appointment payments",
  );

  const existing = (
    await services.paymentsService.getAppointmentPayments(draft.appointmentId)
  ).find(
    (p) =>
      p.method === "payment-link" &&
      p.appId === app._id &&
      p.status === "pending" &&
      p.type === "payment" &&
      p.customerId === draft.customerId &&
      round2(p.amount) === draft.amount &&
      (!p.expiresAt || +new Date(p.expiresAt) > Date.now()),
  );

  logger.debug(
    { appId: app._id, reused: !!existing },
    "Resolving insight payment record",
  );

  const payment =
    existing ??
    (await services.paymentsService.createPayment(
      {
        amount: draft.amount,
        status: "pending",
        method: "payment-link",
        customerId: draft.customerId,
        appointmentId: draft.appointmentId,
        description: "full_payment",
        type: "payment",
        appId: app._id,
        appName: app.name,
        publicId: randomBytes(16).toString("hex"),
        ...(context.actor.actor === "member"
          ? { createdByMemberId: context.actor.actorId }
          : {}),
      },
      context.actor,
    ));

  logger.debug(
    { appId: app._id, paymentId: payment._id },
    "Creating payment link with provider",
  );

  try {
    await provider.createPaymentLink(app, {
      amount: payment.amount,
      customerId: payment.customerId,
      appointmentId: payment.appointmentId,
      description: payment.description,
      type: payment.type,
      paymentId: payment._id,
    });
  } catch (error) {
    logger.error(
      {
        err: error,
        appId: app._id,
        paymentId: payment._id,
        reused: !!existing,
      },
      "Insight payment link creation failed",
    );

    if (!existing) {
      logger.debug(
        { appId: app._id, paymentId: payment._id, stage: "rollback_payment" },
        "Removing failed insight payment record",
      );

      await services.paymentsService
        .deletePayment(payment._id, context.actor)
        .catch((rollbackError) => {
          logger.error(
            { err: rollbackError, appId: app._id, paymentId: payment._id },
            "Insight payment rollback failed",
          );

          throw rollbackError;
        });
    }

    throw error;
  }

  logger.debug(
    { event: "function.return", appId: app._id, paymentId: payment._id },
    "Insight payment link saved",
  );

  return {
    id: payment._id,
    editHref: `/dashboard/appointments/${draft.appointmentId}`,
  };
}

export async function resolvePaymentLinkInsightDestination(
  services: IServicesContainer,
  app: ConnectedAppData,
  asset: string,
  savedId: string,
  insight: InsightCandidate,
): Promise<{
  url: string;
  templateArguments?: Record<string, unknown>;
} | null> {
  const logger = getLoggerFactory(
    "AvoPaymentLinkInsight",
    app.organizationId,
  )("resolveDestination");

  logger.debug(
    { appId: app._id, savedId },
    "Resolving insight payment destination",
  );

  if (asset !== `app:${app._id}:payment-link`) {
    logger.warn(
      { appId: app._id, asset },
      "Unsupported insight payment destination",
    );

    return null;
  }

  try {
    const draft = await paymentLinkDraft(services, insight);
    logger.debug(
      { appId: app._id, savedId },
      "Loading payment for insight destination",
    );

    const payment = await services.paymentsService.getPayment(savedId);
    if (
      !payment ||
      payment.method !== "payment-link" ||
      payment.appId !== app._id ||
      payment.status !== "pending" ||
      payment.type !== "payment" ||
      payment.appointmentId !== draft.appointmentId ||
      payment.customerId !== draft.customerId ||
      Math.round(payment.amount * 100) !== Math.round(draft.amount * 100) ||
      !payment.publicId ||
      (payment.expiresAt && +new Date(payment.expiresAt) <= Date.now())
    ) {
      logger.warn(
        { appId: app._id, savedId },
        "Insight payment destination is no longer valid",
      );

      return null;
    }

    logger.debug(
      { appId: app._id },
      "Loading organization for insight destination",
    );

    const org = await services.organizationService.getOrganization();
    if (!org) {
      logger.error(
        { appId: app._id },
        "Organization unavailable for insight destination",
      );

      throw new Error("Organization not found");
    }

    logger.debug(
      { appId: app._id, savedId },
      "Insight payment destination resolved",
    );

    return {
      url: `${getWebsiteUrl(org)}/payment?id=${encodeURIComponent(payment.publicId)}`,
      templateArguments: { payment: { amount: payment.amount } },
    };
  } catch (error) {
    logger.error(
      { err: error, appId: app._id, savedId },
      "Failed to resolve insight payment destination",
    );

    throw error;
  }
}
