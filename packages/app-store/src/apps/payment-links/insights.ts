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
import { randomBytes } from "node:crypto";

export function paymentLinkInsightMaterials(
  app: ConnectedAppData,
): AppInsightMaterialDefinition[] {
  return [
    {
      asset: `app:${app._id}:payment-link`,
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
  if (!supportsPaymentLinkInsight(insight))
    throw new Error(
      "This insight does not identify an outstanding appointment balance",
    );

  const appointmentId = String(insightFactValue(insight.facts.appointmentId));
  const appointment =
    await services.bookingService.getAppointment(appointmentId);

  const expectedCustomer = insightFactValue(insight.facts.customerId);
  if (
    !appointment ||
    appointment.status !== "confirmed" ||
    appointment.packageUsage ||
    (expectedCustomer && appointment.customerId !== expectedCustomer) ||
    appointment.customer?.isDeleted
  )
    throw new Error(
      "This appointment is no longer eligible for a payment link",
    );

  const amount = round2(
    getAppointmentPaymentInformation(appointment).amountLeft,
  );

  if (!Number.isFinite(amount) || amount <= 0)
    throw new Error("This appointment has no outstanding balance");

  if (amount !== round2(Number(insightFactValue(insight.facts.balance))))
    throw new Error(
      "The balance changed; refresh the insight before creating a payment link",
    );

  const defaults =
    await services.configurationService.getConfiguration("defaultApps");

  if (!defaults?.paymentAppId)
    throw new Error(
      "Configure a default payment processor before creating a payment link",
    );

  const processor = await services.connectedAppsService.getApp(
    defaults.paymentAppId,
  );

  if (!processor || processor.status !== "connected")
    throw new Error("The default payment processor is unavailable");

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
  if (!context) throw new Error("Insight action context is required");

  const draft = await paymentLinkDraft(services, context.insight);
  if (
    draft.appointmentId !== data.appointmentId ||
    draft.customerId !== data.customerId ||
    draft.amount !== data.amount
  )
    throw new Error("The balance changed; prepare this material again");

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
    if (!existing)
      await services.paymentsService.deletePayment(payment._id, context.actor);

    throw error;
  }

  return {
    id: payment._id,
    editHref: `/dashboard/appointments/${draft.appointmentId}`,
  };
}
