import type { AvoInsightDetector } from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import { getAppointmentPaymentInformation } from "@hacado/utils/get-arguments";
import { getDbConnection } from "../database";

export const validateReturnAction: NonNullable<
  AvoInsightDetector["validateAction"]
> = async (insight, action, context) => {
  const { target } = insight;
  const lastVisit = new Date(String(insightFactValue(insight.facts.lastVisit)));
  if (
    action.asset !== "email" ||
    action.kind !== "send-to-target" ||
    target?.type !== "customer" ||
    Number.isNaN(+lastVisit)
  )
    return false;

  const customer = await context.services.customersService.getCustomer(
    target.customerId,
  );

  if (!customer || customer.isDeleted || customer.dontAllowBookings)
    return false;

  const later = await (await getDbConnection())
    .collection("appointments")
    .findOne({
      organizationId: context.organizationId,
      customerId: target.customerId,
      $or: [
        { status: "confirmed", dateTime: { $gt: lastVisit } },
        { status: "pending", dateTime: { $gt: context.now } },
      ],
    });

  return !later;
};

export const validateUnpaidAction: NonNullable<
  AvoInsightDetector["validateAction"]
> = async (insight, action, context) => {
  const { target } = insight;
  if (
    action.asset !== "email" ||
    action.kind !== "send-to-target" ||
    target?.type !== "appointment"
  )
    return false;

  const appointment = await context.services.bookingService.getAppointment(
    target.appointmentId,
  );

  if (
    !appointment ||
    appointment.status !== "confirmed" ||
    appointment.customerId !== target.customerId
  )
    return false;

  const balance = getAppointmentPaymentInformation(appointment).amountLeft;
  return (
    Number.isFinite(balance) &&
    balance > 0 &&
    balance === insightFactValue(insight.facts.balance)
  );
};
