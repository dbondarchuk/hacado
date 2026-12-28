import { getLoggerFactory } from "@hacado/logger";
import type {
  ConnectedAppData,
  ITemplateResourceProvider,
  TemplateResourceTarget,
} from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import { formatAmountWithCurrency, round2 } from "@hacado/utils/currency";
import { getAppointmentPaymentInformation } from "@hacado/utils/get-arguments";
import { getWebsiteUrl } from "@hacado/utils/website";
import { createHash } from "node:crypto";
import { paymentLinkInsightMaterials } from "./insights";

export function paymentLinkTemplateResourceDefinitions(
  app: ConnectedAppData,
  target: TemplateResourceTarget,
) {
  const logger = getLoggerFactory(
    "PaymentLinkTemplateResource",
    app.organizationId,
  )("definitions");

  const material = paymentLinkInsightMaterials(app)[0]!;
  logger.debug(
    { appId: app._id, hasAppointment: !!target.appointmentId },
    "Payment link resource definition available",
  );

  return [
    {
      provider: `app:${app._id}`,
      asset: material.asset,
      roots: material.bindingArgumentRoots!,
      guardRoot: material.bindingGuardRoot,
      linkRoot: material.bindingLinkRoot,
      feature: material.feature,
      permissions: material.permissions,
      label: material.label,
    },
  ];
}

export async function resolvePaymentLinkTemplateResource(
  services: IServicesContainer,
  app: ConnectedAppData,
  asset: string,
  id: string,
  target: TemplateResourceTarget,
) {
  const logger = getLoggerFactory(
    "PaymentLinkTemplateResource",
    app.organizationId,
  )("resolve");

  logger.debug(
    { event: "function.enter", appId: app._id, asset, resourceId: id },
    "Resolving payment link for communication",
  );

  if (asset !== `app:${app._id}:payment-link` || !target.appointmentId) {
    logger.debug(
      { reason: "unsupported_target_or_asset" },
      "Payment link resource unavailable",
    );

    return null;
  }

  const [appointment, payment] = await Promise.all([
    services.bookingService.getAppointment(target.appointmentId),
    services.paymentsService.getPayment(id),
  ]);

  const balance = appointment
    ? round2(getAppointmentPaymentInformation(appointment).amountLeft)
    : 0;

  if (
    !appointment ||
    appointment.status !== "confirmed" ||
    appointment.customerId !== target.customerId ||
    appointment.customer?.isDeleted ||
    appointment.packageUsage ||
    !Number.isFinite(balance) ||
    balance <= 0 ||
    !payment ||
    payment.organizationId !== app.organizationId ||
    payment.method !== "payment-link" ||
    payment.appId !== app._id ||
    payment.status !== "pending" ||
    payment.type !== "payment" ||
    payment.appointmentId !== target.appointmentId ||
    payment.customerId !== target.customerId ||
    round2(payment.amount) !== balance ||
    !payment.publicId ||
    (payment.expiresAt &&
      (!Number.isFinite(+new Date(payment.expiresAt)) ||
        +new Date(payment.expiresAt) <= Date.now()))
  ) {
    logger.debug(
      { appId: app._id, resourceId: id, reason: "payment_or_target_changed" },
      "Payment link resource unavailable",
    );

    return null;
  }

  const org = await services.organizationService.getOrganization();
  if (!org) throw new Error("Organization not found");

  const args = {
    paymentLink: `${getWebsiteUrl(org)}/payment?id=${encodeURIComponent(payment.publicId)}`,
    payment: { amount: payment.amount },
  };

  const version = createHash("sha256")
    .update(
      JSON.stringify({
        args,
        expiresAt: payment.expiresAt ?? null,
        status: payment.status,
        appointmentId: target.appointmentId,
        customerId: target.customerId,
      }),
    )
    .digest("hex");

  logger.debug(
    { event: "function.return", appId: app._id, resourceId: id },
    "Payment link resource resolved",
  );

  return { arguments: args, version };
}

export function paymentLinkTemplateResourceProvider(
  services: IServicesContainer,
): ITemplateResourceProvider {
  return {
    getTemplateResourceDefinitions: async (app, target) =>
      paymentLinkTemplateResourceDefinitions(app, target),
    async listTemplateResourceOptions(app, asset, target, query) {
      const logger = getLoggerFactory(
        "PaymentLinkTemplateResource",
        app.organizationId,
      )("list");

      logger.debug(
        { appId: app._id, asset, stage: "load_payments" },
        "Listing payment link resources",
      );

      if (!target.appointmentId || asset !== `app:${app._id}:payment-link`) {
        logger.debug(
          { appId: app._id, asset, reason: "unsupported_target_or_asset" },
          "Payment link resources unavailable",
        );

        return { items: [], hasMore: false };
      }

      const [payments, appointment, config] = await Promise.all([
        services.paymentsService.getAppointmentPayments(target.appointmentId),
        services.bookingService.getAppointment(target.appointmentId),
        services.configurationService.getConfigurations("general", "brand"),
      ]);

      const balance = appointment
        ? round2(getAppointmentPaymentInformation(appointment).amountLeft)
        : 0;

      if (
        !appointment ||
        appointment.status !== "confirmed" ||
        appointment.customerId !== target.customerId ||
        appointment.customer?.isDeleted ||
        appointment.packageUsage ||
        !Number.isFinite(balance) ||
        balance <= 0
      ) {
        logger.debug(
          { appId: app._id, reason: "target_unavailable" },
          "Payment link resources unavailable",
        );

        return { items: [], hasMore: false };
      }

      const candidates = payments.filter(
        (payment) =>
          payment.method === "payment-link" &&
          payment.appId === app._id &&
          payment.customerId === target.customerId &&
          payment.status === "pending" &&
          payment.type === "payment" &&
          round2(payment.amount) === balance &&
          !!payment.publicId &&
          (!payment.expiresAt ||
            (Number.isFinite(+new Date(payment.expiresAt)) &&
              +new Date(payment.expiresAt) > Date.now())) &&
          (!query.search ||
            formatAmountWithCurrency(
              payment.amount,
              config.brand.language,
              config.general.currency,
            )
              .toLowerCase()
              .includes(query.search.toLowerCase())),
      );

      const start = Math.max(0, query.page - 1) * query.limit;
      const resolved = await Promise.all(
        candidates.slice(start, start + query.limit).map(async (payment) => ({
          payment,
          value: await resolvePaymentLinkTemplateResource(
            services,
            app,
            asset,
            payment._id,
            target,
          ),
        })),
      );

      const options = resolved
        .filter(({ value }) => !!value)
        .map(({ payment }) => ({
          id: payment._id,
          label: formatAmountWithCurrency(
            payment.amount,
            config.brand.language,
            config.general.currency,
          ),
        }));

      logger.debug(
        { appId: app._id, count: options.length },
        "Payment link resources listed",
      );

      return {
        items: options,
        hasMore: start + query.limit < candidates.length,
      };
    },
    resolveTemplateResource: (app, asset, id, target) =>
      resolvePaymentLinkTemplateResource(services, app, asset, id, target),
  };
}
