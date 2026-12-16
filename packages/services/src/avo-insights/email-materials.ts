import type {
  InsightCandidate,
  InsightEmailAction,
  InsightEmailDraft,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";
import type { IServicesContainer } from "@hacado/types/services";

/** Explicit template intent wins even when an insight references a customer. */
export function getInsightEmailAction(
  insight: Pick<InsightCandidate, "detectorId" | "facts" | "emailAction">,
): InsightEmailAction {
  // Marketing materials remain templates until consent/unsubscribe is supported.
  if (insight.detectorId !== "unpaid" || insight.emailAction === "template")
    return "template";

  return [insight.facts.appointmentId].some(
    (fact) =>
      typeof insightFactValue(fact) === "string" &&
      String(insightFactValue(fact)).trim(),
  )
    ? "customer-message"
    : "template";
}

export async function buildInsightEmailDraft(
  services: IServicesContainer,
  insight: InsightCandidate,
  preparation: InsightPreparation,
): Promise<InsightEmailDraft> {
  if (getInsightEmailAction(insight) !== "customer-message")
    throw new Error("This email is intended to create a reusable template");

  const appointmentId = insightFactValue(insight.facts.appointmentId);
  const customerId = insightFactValue(insight.facts.customerId);
  let target: InsightEmailDraft["target"];
  let customer;
  if (typeof appointmentId === "string" && appointmentId) {
    const appointment =
      await services.bookingService.getAppointment(appointmentId);

    if (!appointment || (customerId && appointment.customerId !== customerId))
      throw new Error(
        "The insight recipient changed; refresh and review the insight",
      );

    customer = appointment.customer;
    target = { appointmentId: appointment._id };
  } else if (typeof customerId === "string" && customerId) {
    customer = await services.customersService.getCustomer(customerId);
    target = { customerId };
  } else throw new Error("This insight does not identify a single customer");

  if (!customer || customer.isDeleted || !customer.email?.trim())
    throw new Error("This customer does not have an available email address");

  const data = preparation.result?.data ?? {};
  const parsed = sendEmailCommunicationRequestSchema.shape.content.safeParse(
    data.content,
  );

  if (!parsed.success)
    throw new Error("This email draft is incomplete; prepare it again");

  const content = parsed.data;
  const subject = (data.settings as Record<string, unknown> | undefined)
    ?.subject;

  return {
    preparationId: preparation._id,
    revision: preparation.revision,
    target,
    message: {
      channel: "email",
      subject: typeof subject === "string" ? subject : "",
      content,
    },
  };
}
