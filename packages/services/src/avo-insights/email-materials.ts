import type {
  InsightCandidate,
  InsightEmailAction,
  InsightEmailDraft,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";
import type { IServicesContainer } from "@hacado/types/services";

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

    return {
      appointment: null,
      customer,
      customerId: target.customerId,
      draftTarget: { customerId: target.customerId },
    };
  }

  return null;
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
