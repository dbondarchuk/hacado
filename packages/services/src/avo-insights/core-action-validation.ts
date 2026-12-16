import { getLoggerFactory } from "@hacado/logger";
import type { AvoInsightDetector } from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import { getAppointmentPaymentInformation } from "@hacado/utils/get-arguments";
import { getDbConnection } from "../database";

export const validateReturnAction: NonNullable<
  AvoInsightDetector["validateAction"]
> = async (insight, action, context) => {
  const logger = getLoggerFactory(
    "AvoInsightsValidation",
    context.organizationId,
  )("validateReturn");

  const { target } = insight;
  const lastVisit = new Date(String(insightFactValue(insight.facts.lastVisit)));
  if (
    action.asset !== "email" ||
    action.kind !== "send-to-target" ||
    target?.type !== "customer" ||
    Number.isNaN(+lastVisit)
  ) {
    logger.debug(
      {
        detectorId: insight.detectorId,
        reason: "unsupported_action_or_target",
      },
      "Return insight action rejected",
    );

    return false;
  }

  const customer = await context.services.customersService.getCustomer(
    target.customerId,
  );

  if (!customer || customer.isDeleted || customer.dontAllowBookings) {
    logger.debug(
      { detectorId: insight.detectorId, reason: "customer_unavailable" },
      "Return insight action rejected",
    );

    return false;
  }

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

  logger.debug(
    {
      detectorId: insight.detectorId,
      valid: !later,
      reason: later ? "subsequent_booking" : "eligible",
    },
    "Return insight action checked",
  );

  return !later;
};

export const validateUnpaidAction: NonNullable<
  AvoInsightDetector["validateAction"]
> = async (insight, action, context) => {
  const logger = getLoggerFactory(
    "AvoInsightsValidation",
    context.organizationId,
  )("validateUnpaid");

  const { target } = insight;
  if (
    action.asset !== "email" ||
    action.kind !== "send-to-target" ||
    target?.type !== "appointment"
  ) {
    logger.debug(
      {
        detectorId: insight.detectorId,
        reason: "unsupported_action_or_target",
      },
      "Unpaid insight action rejected",
    );

    return false;
  }

  const appointment = await context.services.bookingService.getAppointment(
    target.appointmentId,
  );

  if (
    !appointment ||
    appointment.status !== "confirmed" ||
    appointment.customerId !== target.customerId
  ) {
    logger.debug(
      { detectorId: insight.detectorId, reason: "appointment_changed" },
      "Unpaid insight action rejected",
    );

    return false;
  }

  const balance = getAppointmentPaymentInformation(appointment).amountLeft;
  const valid =
    Number.isFinite(balance) &&
    balance > 0 &&
    balance === insightFactValue(insight.facts.balance);

  logger.debug(
    {
      detectorId: insight.detectorId,
      valid,
      reason: valid ? "eligible" : "balance_changed",
    },
    "Unpaid insight action checked",
  );

  return valid;
};
