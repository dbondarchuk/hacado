import { getLoggerFactory } from "@hacado/logger";
import type { AvoInsightDetector } from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import type { AppointmentEntity } from "@hacado/types/booking";
import { getAppointmentPaymentInformation } from "@hacado/utils/get-arguments";
import { getDbConnection } from "../database";

/** Recheck the card and the values used to render its email before approval and delivery. */
export const validateGiftBalanceAction: NonNullable<
  AvoInsightDetector["validateAction"]
> = async (insight, action, context) => {
  const logger = getLoggerFactory(
    "AvoInsightsValidation",
    context.organizationId,
  )("validateGiftBalance");

  logger.debug(
    { detectorId: insight.detectorId },
    "Checking gift balance action",
  );

  const target = insight.target;
  if (
    action.asset !== "email" ||
    action.kind !== "send-to-target" ||
    target?.type !== "customer" ||
    !target.giftCardId
  ) {
    logger.debug(
      {
        detectorId: insight.detectorId,
        reason: "unsupported_action_or_target",
      },
      "Gift balance action rejected",
    );

    return false;
  }

  const [card, customer] = await Promise.all([
    context.services.giftCardsService.getGiftCard(target.giftCardId),
    context.services.customersService.getCustomer(target.customerId),
  ]);

  if (
    !card ||
    !customer ||
    customer.isDeleted ||
    card.customerId !== target.customerId ||
    card.status !== "active" ||
    !card.code?.trim() ||
    !Number.isFinite(card.amountLeft) ||
    card.amountLeft <= 0 ||
    +new Date(card.createdAt) > +context.now - 60 * 86400000 ||
    (card.expiresAt && +new Date(card.expiresAt) <= +context.now)
  ) {
    logger.debug(
      {
        detectorId: insight.detectorId,
        reason: "card_or_customer_unavailable",
      },
      "Gift balance action rejected",
    );

    return false;
  }

  const expiryDate = card.expiresAt ? new Date(card.expiresAt) : undefined;
  const createdDate = new Date(card.createdAt);
  if (Number.isNaN(+createdDate) || (expiryDate && Number.isNaN(+expiryDate))) {
    logger.debug(
      { detectorId: insight.detectorId, reason: "invalid_dates" },
      "Gift balance action rejected",
    );

    return false;
  }

  const expiry = expiryDate?.toISOString() ?? "";
  const valid =
    card.amountLeft === insightFactValue(insight.facts.balance) &&
    (card.code ?? "") === insightFactValue(insight.facts.code) &&
    expiry === (insightFactValue(insight.facts.expiresAt) ?? "") &&
    createdDate.toISOString() === insightFactValue(insight.facts.issuedAt) &&
    (insight.facts.amount === undefined ||
      card.amount === insightFactValue(insight.facts.amount));

  logger.debug(
    {
      detectorId: insight.detectorId,
      valid,
      reason: valid ? "eligible" : "card_changed",
    },
    "Gift balance action checked",
  );

  return valid;
};

/** Check that the same completed visit still represents the customer's milestone. */
export const validateMilestoneAction: NonNullable<
  AvoInsightDetector["validateAction"]
> = async (insight, action, context) => {
  const logger = getLoggerFactory(
    "AvoInsightsValidation",
    context.organizationId,
  )("validateMilestone");

  logger.debug({ detectorId: insight.detectorId }, "Checking milestone action");
  const { target } = insight;
  const lastVisit = new Date(String(insightFactValue(insight.facts.lastVisit)));
  const visits = insightFactValue(insight.facts.visits);
  if (
    action.asset !== "email" ||
    action.kind !== "send-to-target" ||
    target?.type !== "customer" ||
    Number.isNaN(+lastVisit) ||
    typeof visits !== "number" ||
    visits <= 0 ||
    visits % 10 !== 0
  ) {
    logger.debug(
      {
        detectorId: insight.detectorId,
        reason: "unsupported_action_or_target",
      },
      "Milestone action rejected",
    );

    return false;
  }

  const customer = await context.services.customersService.getCustomer(
    target.customerId,
  );

  if (!customer || customer.isDeleted || customer.dontAllowBookings) {
    logger.debug(
      { detectorId: insight.detectorId, reason: "customer_unavailable" },
      "Milestone action rejected",
    );

    return false;
  }

  const appointments = (await getDbConnection()).collection<AppointmentEntity>(
    "appointments",
  );

  if (+lastVisit < +context.now - 366 * 86400000) {
    logger.debug(
      { detectorId: insight.detectorId, reason: "visit_too_old" },
      "Milestone action rejected",
    );

    return false;
  }

  const [latest] = await appointments
    .find(
      {
        organizationId: context.organizationId,
        customerId: target.customerId,
        status: "confirmed",
        dateTime: {
          $gte: lastVisit,
          $lte: context.now,
        },
        $expr: {
          $lte: [
            { $add: ["$dateTime", { $multiply: ["$totalDuration", 60000] }] },
            context.now,
          ],
        },
      },
      { projection: { _id: 0, dateTime: 1, totalDuration: 1 } },
    )
    .sort({ dateTime: -1 })
    .limit(1)
    .toArray();

  if (
    !latest ||
    +new Date(latest.dateTime) !== +lastVisit ||
    +context.now - (+lastVisit + latest.totalDuration * 60000) > 7 * 86400000
  ) {
    logger.debug(
      { detectorId: insight.detectorId, reason: "visit_changed_or_expired" },
      "Milestone action rejected",
    );

    return false;
  }

  const valid =
    (await appointments.countDocuments({
      organizationId: context.organizationId,
      customerId: target.customerId,
      status: "confirmed",
      dateTime: { $lte: lastVisit },
    })) === visits;

  logger.debug(
    {
      detectorId: insight.detectorId,
      valid,
      reason: valid ? "eligible" : "visit_count_changed",
    },
    "Milestone action checked",
  );

  return valid;
};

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
