import type {
  InsightCandidate,
  InsightEmailAction,
  InsightEmailDraft,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";
import type { IServicesContainer } from "@hacado/types/services";

function containsCustomerName(text: string, name: string) {
  const haystack = text.toLowerCase();
  const needle = name.toLowerCase();
  let from = 0;
  let index: number;

  while ((index = haystack.indexOf(needle, from)) !== -1) {
    const before = haystack.slice(0, index);
    const after = haystack.slice(index + needle.length);
    if (!/[\p{L}\p{N}]$/u.test(before) && !/^[\p{L}\p{N}]/u.test(after)) {
      return true;
    }

    from = index + 1;
  }

  return false;
}

export function reusableInsightEmailContent(
  insight: InsightCandidate,
  preparation: InsightPreparation,
  _language: string,
) {
  const data = preparation.result?.data ?? {};
  const settings = (data.settings ?? {}) as Record<string, unknown>;
  if (
    !preparation.source &&
    (insight.target?.type === "customer" ||
      insight.target?.type === "appointment")
  ) {
    const text = JSON.stringify({
      content: data.content,
      subject: settings.subject,
    });

    const name = String(insightFactValue(insight.facts.customer) ?? "").trim();
    if (
      !text.includes("{{customer.name}}") ||
      (name.length >= 3 &&
        containsCustomerName(text.replace(/\{\{[^}]+\}\}/g, ""), name))
    ) {
      throw new Error(
        "This draft contains customer-specific details. Generate a reusable email before saving it as a template.",
      );
    }
  }

  return data.content;
}

/** Choose the supported email action from the declared target and preference. */
export function getInsightEmailAction(
  insight: InsightCandidate,
): InsightEmailAction {
  const { target, materials } = insight;
  return materials?.email?.preferredAction === "send-to-target" &&
    (target?.type === "customer" || target?.type === "appointment") &&
    !!target.customerId &&
    (target.type !== "appointment" || !!target.appointmentId)
    ? "customer-message"
    : "template";
}

/** Resolve the current recipient within the organization's services. */
export async function resolveInsightEmailTarget(
  services: IServicesContainer,
  insight: InsightCandidate,
) {
  const { target } = insight;
  if (target?.type === "appointment") {
    const appointment = await services.bookingService.getAppointment(
      target.appointmentId,
    );

    if (
      !appointment ||
      appointment.customerId !== target.customerId ||
      !appointment.customer ||
      appointment.customer.isDeleted ||
      !appointment.customer.email?.trim()
    ) {
      return null;
    }

    return {
      appointment,
      customer: appointment.customer,
      customerId: target.customerId,
      draftTarget: { appointmentId: appointment._id },
    };
  }

  if (target?.type === "customer") {
    const customer = await services.customersService.getCustomer(
      target.customerId,
    );

    if (!customer || customer.isDeleted || !customer.email?.trim()) return null;

    const giftCard = target.giftCardId
      ? await services.giftCardsService.getGiftCard(target.giftCardId)
      : undefined;

    if (
      target.giftCardId &&
      (!giftCard || giftCard.customerId !== customer._id)
    ) {
      return null;
    }

    return {
      appointment: null,
      customer,
      customerId: target.customerId,
      giftCard: giftCard ? insightGiftCardArguments(giftCard) : undefined,
      draftTarget: { customerId: target.customerId },
    };
  }

  return null;
}

/** Expose only card details supported by the email template, not payment or customer records. */
export function insightGiftCardArguments(card: {
  code?: string;
  amount: number;
  amountLeft: number;
  createdAt: Date;
  expiresAt?: Date | null;
}) {
  return {
    code: card.code ?? "",
    amount: card.amount,
    amountLeft: card.amountLeft,
    createdAt: new Date(card.createdAt),
    ...(card.expiresAt ? { expiresAt: new Date(card.expiresAt) } : {}),
  };
}

export async function buildInsightEmailDraft(
  services: IServicesContainer,
  insight: InsightCandidate,
  preparation: InsightPreparation,
): Promise<InsightEmailDraft> {
  if (getInsightEmailAction(insight) !== "customer-message") {
    throw new Error("This email is intended to create a reusable template");
  }

  const resolved = await resolveInsightEmailTarget(services, insight);
  if (!resolved) {
    throw new Error(
      "This customer does not have an available email address or the recipient changed",
    );
  }

  const data = preparation.result?.data ?? {};
  const parsed = sendEmailCommunicationRequestSchema.shape.content.safeParse(
    data.content,
  );

  if (!parsed.success) {
    throw new Error("This email draft is incomplete; prepare it again");
  }

  const content = parsed.data;
  const subject = (data.settings as Record<string, unknown> | undefined)
    ?.subject;

  return {
    preparationId: preparation._id,
    revision: preparation.revision,
    target: resolved.draftTarget,
    message: {
      channel: "email",
      subject: typeof subject === "string" ? subject : "",
      content,
    },
  };
}
