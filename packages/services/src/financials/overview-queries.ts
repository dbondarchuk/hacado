import type {
  BookingProgressAnalyticsDaily,
  Payment,
  PaymentSummary,
} from "@hacado/types/booking";
import { closedAppointmentStatuses } from "@hacado/types/booking";
import type { GeneralConfiguration } from "@hacado/types/configuration/general";
import type {
  BookingConversionStats,
  BookingStats,
  BookingStatsOverTime,
  BookingStepBreakdown,
  CustomerDataPoint,
  FinancialMetrics,
  FinancialOverviewPeriod,
  RevenueDataPoint,
  ServiceDataPoint,
  TimeGrouping,
} from "@hacado/types/financials";
import type { DateRange } from "@hacado/types/general";
import { DateTime } from "luxon";
import { Filter } from "mongodb";
import { summarizeBookingProgress } from "../booking-tracking";
import {
  BOOKING_PROGRESS_ANALYTICS_DAILY_COLLECTION_NAME,
  CONFIGURATION_COLLECTION_NAME,
} from "../collections";
import { getDbConnection } from "../database";

const PAYMENTS_COLLECTION_NAME = "payments";

/** Collection name for gift cards; payments linked as giftCard.paymentId are excluded (gift card purchases, not service revenue). */
const GIFT_CARDS_COLLECTION_NAME = "gift-cards";

const closedStatuses = [...closedAppointmentStatuses];

function estimatedRevenueAddFields() {
  return {
    $addFields: {
      estimatedRevenue: {
        $cond: [
          { $in: ["$status", ["confirmed", "pending"]] },
          "$totalPrice",
          {
            $cond: [
              {
                $and: [
                  { $in: ["$status", closedStatuses] },
                  { $gt: ["$netPaymentAmount", 0] },
                ],
              },
              "$netPaymentAmount",
              0,
            ],
          },
        ],
      },
    },
  };
}

function getTimeGroupingFormat(timeGrouping: TimeGrouping): string {
  switch (timeGrouping) {
    case "week":
      return "%Y-W%U";
    case "month":
      return "%Y-%m";
    case "day":
    default:
      return "%Y-%m-%d";
  }
}

function toIsoRange(range: DateRange | undefined): {
  start?: string;
  end?: string;
} {
  return {
    start: range?.start?.toISOString(),
    end: range?.end?.toISOString(),
  };
}

/** Resolve a named financials period (and prior comparable range) in the org timezone. */
export function resolveFinancialOverviewPeriodRanges(
  period: FinancialOverviewPeriod,
  timeZone: string,
): { range?: DateRange; compareRange?: DateRange } {
  const now = DateTime.now().setZone(timeZone);

  switch (period) {
    case "thisWeek": {
      const start = now.startOf("week");
      const end = now.endOf("week");
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: start.minus({ weeks: 1 }).toJSDate(),
          end: end.minus({ weeks: 1 }).toJSDate(),
        },
      };
    }
    case "lastWeek": {
      const start = now.minus({ weeks: 1 }).startOf("week");
      const end = now.minus({ weeks: 1 }).endOf("week");
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: start.minus({ weeks: 1 }).toJSDate(),
          end: end.minus({ weeks: 1 }).toJSDate(),
        },
      };
    }
    case "thisMonth": {
      const start = now.startOf("month");
      const end = now.endOf("month");
      const prior = now.minus({ months: 1 });
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: prior.startOf("month").toJSDate(),
          end: prior.endOf("month").toJSDate(),
        },
      };
    }
    case "lastMonth": {
      const prior = now.minus({ months: 1 });
      const start = prior.startOf("month");
      const end = prior.endOf("month");
      const before = now.minus({ months: 2 });
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: before.startOf("month").toJSDate(),
          end: before.endOf("month").toJSDate(),
        },
      };
    }
    case "thisYear": {
      const start = now.startOf("year");
      const end = now.endOf("year");
      const prior = now.minus({ years: 1 });
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: prior.startOf("year").toJSDate(),
          end: prior.endOf("year").toJSDate(),
        },
      };
    }
    case "lastYear": {
      const prior = now.minus({ years: 1 });
      const start = prior.startOf("year");
      const end = prior.endOf("year");
      const before = now.minus({ years: 2 });
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: before.startOf("year").toJSDate(),
          end: before.endOf("year").toJSDate(),
        },
      };
    }
    case "allTime":
    default:
      return { range: undefined, compareRange: undefined };
  }
}

export function defaultTimeGroupingForPeriod(
  period: FinancialOverviewPeriod | "custom",
): TimeGrouping {
  switch (period) {
    case "thisWeek":
    case "lastWeek":
      return "day";
    case "thisYear":
    case "lastYear":
    case "allTime":
      return "month";
    case "thisMonth":
    case "lastMonth":
    case "custom":
    default:
      return "day";
  }
}

export function createFinancialOverviewQueries(organizationId: string) {
  async function getFinancialMetrics(
    dateRange?: DateRange,
  ): Promise<FinancialMetrics> {
    const db = await getDbConnection();
    const appointments = db.collection("appointments");

    const $and: any[] = [
      {
        organizationId: organizationId,
      },
    ];

    if (dateRange?.start || dateRange?.end) {
      if (dateRange.start) {
        $and.push({
          dateTime: {
            $gte: dateRange.start,
          },
        });
      }

      if (dateRange.end) {
        $and.push({
          dateTime: {
            $lte: dateRange.end,
          },
        });
      }
    }

    const pipeline = [
      { $match: { $and } },
      {
        $lookup: {
          from: "payments",
          localField: "_id",
          foreignField: "appointmentId",
          as: "payments",
        },
      },
      {
        $lookup: {
          from: GIFT_CARDS_COLLECTION_NAME,
          pipeline: [
            { $match: { organizationId: organizationId } },
            { $project: { paymentId: 1, _id: 0 } },
          ],
          as: "giftCardPaymentIds",
        },
      },
      {
        $addFields: {
          giftCardPaymentIdList: {
            $map: {
              input: "$giftCardPaymentIds",
              as: "g",
              in: "$$g.paymentId",
            },
          },
          paymentsExcludingGiftCardPurchases: {
            $filter: {
              input: "$payments",
              as: "p",
              cond: {
                $not: {
                  $in: ["$$p._id", { $ifNull: ["$giftCardPaymentIdList", []] }],
                },
              },
            },
          },
        },
      },
      {
        $addFields: {
          totalPaidAmount: {
            $sum: {
              $map: {
                input: "$paymentsExcludingGiftCardPurchases",
                as: "payment",
                in: {
                  $cond: [
                    { $eq: ["$$payment.status", "paid"] },
                    "$$payment.amount",
                    0,
                  ],
                },
              },
            },
          },
          totalRefundedAmount: {
            $sum: {
              $map: {
                input: "$paymentsExcludingGiftCardPurchases",
                as: "payment",
                in: {
                  $cond: [
                    { $eq: ["$$payment.status", "refunded"] },
                    "$$payment.amount",
                    0,
                  ],
                },
              },
            },
          },
          netPaymentAmount: {
            $sum: {
              $map: {
                input: "$paymentsExcludingGiftCardPurchases",
                as: "payment",
                in: {
                  $cond: [
                    { $eq: ["$$payment.status", "paid"] },
                    {
                      $subtract: [
                        "$$payment.amount",
                        {
                          $add: [
                            {
                              $sum: {
                                $map: {
                                  input: {
                                    $ifNull: ["$$payment.refunds", []],
                                  },
                                  as: "refund",
                                  in: "$$refund.amount",
                                },
                              },
                            },
                            {
                              $sum: {
                                $map: {
                                  input: { $ifNull: ["$$payment.fees", []] },
                                  as: "fee",
                                  in: "$$fee.amount",
                                },
                              },
                            },
                          ],
                        },
                      ],
                    },
                    0,
                  ],
                },
              },
            },
          },
        },
      },
      estimatedRevenueAddFields(),
      {
        $group: {
          _id: null,
          estimatedRevenue: { $sum: "$estimatedRevenue" },
          totalPayments: { $sum: "$totalPaidAmount" },
          netPayments: { $sum: "$netPaymentAmount" },
          activeAppointments: {
            $sum: {
              $cond: [{ $in: ["$status", ["confirmed", "pending"]] }, 1, 0],
            },
          },
          canceledAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "canceled"] }, 1, 0] },
          },
          noShowAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "noShow"] }, 1, 0] },
          },
        },
      },
    ];

    const result = await appointments.aggregate(pipeline).toArray();
    const metrics = result[0] || {
      estimatedRevenue: 0,
      totalPayments: 0,
      netPayments: 0,
      activeAppointments: 0,
      canceledAppointments: 0,
      noShowAppointments: 0,
    };

    return {
      estimatedRevenue: metrics.estimatedRevenue || 0,
      totalPayments: metrics.totalPayments || 0,
      netPayments: metrics.netPayments || 0,
      activeAppointments: metrics.activeAppointments || 0,
      canceledAppointments: metrics.canceledAppointments || 0,
      noShowAppointments: metrics.noShowAppointments || 0,
    };
  }

  async function getRecentPayments(
    limit: number = 10,
    dateRange?: DateRange,
  ): Promise<PaymentSummary[]> {
    const db = await getDbConnection();
    const payments = db.collection<Payment>(PAYMENTS_COLLECTION_NAME);

    const $and: Filter<Payment>[] = [
      {
        organizationId: organizationId,
      },
    ];

    if (dateRange?.start || dateRange?.end) {
      if (dateRange.start) {
        $and.push({
          paidAt: {
            $gte: dateRange.start,
          },
        });
      }

      if (dateRange.end) {
        $and.push({
          paidAt: {
            $lte: dateRange.end,
          },
        });
      }
    }

    const pipeline = [
      { $match: { $and } },
      {
        $lookup: {
          from: "appointments",
          localField: "appointmentId",
          foreignField: "_id",
          as: "appointment",
        },
      },
      {
        $lookup: {
          from: "customers",
          localField: "customerId",
          foreignField: "_id",
          as: "customer",
        },
      },
      {
        $addFields: {
          serviceName: { $arrayElemAt: ["$appointment.service.name", 0] },
          customerName: { $arrayElemAt: ["$customer.name", 0] },
          appointment: "$$REMOVE",
        },
      },
      {
        $sort: { paidAt: -1 },
      },
      {
        $limit: limit,
      },
    ];

    return (await payments.aggregate(pipeline).toArray()) as PaymentSummary[];
  }

  async function getRevenueOverTime(
    dateRange?: DateRange,
    timeGrouping: TimeGrouping = "day",
  ): Promise<RevenueDataPoint[]> {
    const db = await getDbConnection();
    const appointments = db.collection("appointments");

    const $and: any[] = [
      {
        organizationId: organizationId,
      },
    ];

    if (dateRange?.start || dateRange?.end) {
      if (dateRange.start) {
        $and.push({
          dateTime: {
            $gte: dateRange.start,
          },
        });
      }

      if (dateRange.end) {
        $and.push({
          dateTime: {
            $lte: dateRange.end,
          },
        });
      }
    }

    const pipeline = [
      { $match: { $and } },
      {
        $lookup: {
          from: "payments",
          localField: "_id",
          foreignField: "appointmentId",
          as: "payments",
        },
      },
      {
        $lookup: {
          from: GIFT_CARDS_COLLECTION_NAME,
          pipeline: [
            { $match: { organizationId: organizationId } },
            { $project: { paymentId: 1, _id: 0 } },
          ],
          as: "giftCardPaymentIds",
        },
      },
      {
        $addFields: {
          giftCardPaymentIdList: {
            $map: {
              input: "$giftCardPaymentIds",
              as: "g",
              in: "$$g.paymentId",
            },
          },
          paymentsExcludingGiftCardPurchases: {
            $filter: {
              input: "$payments",
              as: "p",
              cond: {
                $not: {
                  $in: ["$$p._id", { $ifNull: ["$giftCardPaymentIdList", []] }],
                },
              },
            },
          },
        },
      },
      {
        $addFields: {
          totalPaidAmount: {
            $sum: {
              $map: {
                input: "$paymentsExcludingGiftCardPurchases",
                as: "payment",
                in: {
                  $cond: [
                    { $eq: ["$$payment.status", "paid"] },
                    "$$payment.amount",
                    0,
                  ],
                },
              },
            },
          },
          totalRefundedAmount: {
            $sum: {
              $map: {
                input: "$paymentsExcludingGiftCardPurchases",
                as: "payment",
                in: {
                  $cond: [
                    { $eq: ["$$payment.status", "refunded"] },
                    "$$payment.amount",
                    0,
                  ],
                },
              },
            },
          },
          netPaymentAmount: {
            $sum: {
              $map: {
                input: "$paymentsExcludingGiftCardPurchases",
                as: "payment",
                in: {
                  $cond: [
                    { $eq: ["$$payment.status", "paid"] },
                    {
                      $subtract: [
                        "$$payment.amount",
                        {
                          $add: [
                            {
                              $sum: {
                                $map: {
                                  input: {
                                    $ifNull: ["$$payment.refunds", []],
                                  },
                                  as: "refund",
                                  in: "$$refund.amount",
                                },
                              },
                            },
                            {
                              $sum: {
                                $map: {
                                  input: { $ifNull: ["$$payment.fees", []] },
                                  as: "fee",
                                  in: "$$fee.amount",
                                },
                              },
                            },
                          ],
                        },
                      ],
                    },
                    0,
                  ],
                },
              },
            },
          },
        },
      },
      estimatedRevenueAddFields(),
      {
        $group: {
          _id: {
            $dateToString: {
              format: getTimeGroupingFormat(timeGrouping),
              date: "$dateTime",
            },
          },
          estimatedRevenue: { $sum: "$estimatedRevenue" },
          totalPayments: { $sum: "$totalPaidAmount" },
          netPayments: { $sum: "$netPaymentAmount" },
          confirmedAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] },
          },
          noShowAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "noShow"] }, 1, 0] },
          },
          canceledAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "canceled"] }, 1, 0] },
          },
          declinedAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "declined"] }, 1, 0] },
          },
        },
      },
      {
        $sort: { _id: 1 },
      },
      {
        $project: {
          _id: 0,
          date: "$_id",
          estimatedRevenue: 1,
          totalPayments: 1,
          netPayments: 1,
          confirmedAppointments: 1,
          noShowAppointments: 1,
          canceledAppointments: 1,
          declinedAppointments: 1,
        },
      },
    ];

    return appointments.aggregate<RevenueDataPoint>(pipeline).toArray();
  }

  async function getServiceDistribution(
    dateRange?: DateRange,
  ): Promise<ServiceDataPoint[]> {
    const db = await getDbConnection();
    const appointments = db.collection("appointments");

    const $and: any[] = [
      {
        organizationId: organizationId,
      },
    ];

    if (dateRange?.start || dateRange?.end) {
      if (dateRange.start) {
        $and.push({
          dateTime: {
            $gte: dateRange.start,
          },
        });
      }

      if (dateRange.end) {
        $and.push({
          dateTime: {
            $lte: dateRange.end,
          },
        });
      }
    }

    const pipeline = [
      { $match: { $and } },
      {
        $lookup: {
          from: "payments",
          localField: "_id",
          foreignField: "appointmentId",
          as: "payments",
        },
      },
      {
        $lookup: {
          from: GIFT_CARDS_COLLECTION_NAME,
          pipeline: [
            { $match: { organizationId: organizationId } },
            { $project: { paymentId: 1, _id: 0 } },
          ],
          as: "giftCardPaymentIds",
        },
      },
      {
        $addFields: {
          giftCardPaymentIdList: {
            $map: {
              input: "$giftCardPaymentIds",
              as: "g",
              in: "$$g.paymentId",
            },
          },
          paymentsExcludingGiftCardPurchases: {
            $filter: {
              input: "$payments",
              as: "p",
              cond: {
                $not: {
                  $in: ["$$p._id", { $ifNull: ["$giftCardPaymentIdList", []] }],
                },
              },
            },
          },
        },
      },
      {
        $addFields: {
          totalPaidAmount: {
            $sum: {
              $map: {
                input: "$paymentsExcludingGiftCardPurchases",
                as: "payment",
                in: {
                  $cond: [
                    { $eq: ["$$payment.status", "paid"] },
                    "$$payment.amount",
                    0,
                  ],
                },
              },
            },
          },
          netPaymentAmount: {
            $sum: {
              $map: {
                input: "$paymentsExcludingGiftCardPurchases",
                as: "payment",
                in: {
                  $cond: [
                    { $eq: ["$$payment.status", "paid"] },
                    {
                      $subtract: [
                        "$$payment.amount",
                        {
                          $add: [
                            {
                              $sum: {
                                $map: {
                                  input: {
                                    $ifNull: ["$$payment.refunds", []],
                                  },
                                  as: "refund",
                                  in: "$$refund.amount",
                                },
                              },
                            },
                            {
                              $sum: {
                                $map: {
                                  input: { $ifNull: ["$$payment.fees", []] },
                                  as: "fee",
                                  in: "$$fee.amount",
                                },
                              },
                            },
                          ],
                        },
                      ],
                    },
                    0,
                  ],
                },
              },
            },
          },
        },
      },
      estimatedRevenueAddFields(),
      {
        $group: {
          _id: "$service.name",
          count: { $sum: 1 },
          revenue: { $sum: "$estimatedRevenue" },
        },
      },
      {
        $sort: { count: -1 },
      },
      {
        $project: {
          _id: 0,
          serviceName: "$_id",
          count: 1,
          revenue: 1,
        },
      },
    ];

    return appointments
      .aggregate<{
        serviceName: string;
        count: number;
        revenue: number;
      }>(pipeline)
      .toArray();
  }

  async function getCustomerData(
    dateRange?: DateRange,
    timeGrouping: TimeGrouping = "day",
  ): Promise<CustomerDataPoint[]> {
    const db = await getDbConnection();
    const appointments = db.collection("appointments");

    const $and: any[] = [
      {
        organizationId: organizationId,
      },
    ];

    if (dateRange?.start || dateRange?.end) {
      if (dateRange.start) {
        $and.push({
          dateTime: {
            $gte: dateRange.start,
          },
        });
      }

      if (dateRange.end) {
        $and.push({
          dateTime: {
            $lte: dateRange.end,
          },
        });
      }
    }

    const pipeline = [
      { $match: { $and } },
      {
        $lookup: {
          from: "appointments",
          let: { customerId: "$customerId", currentDate: "$dateTime" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$customerId", "$$customerId"] },
                    { $lt: ["$dateTime", "$$currentDate"] },
                  ],
                },
              },
            },
          ],
          as: "previousAppointments",
        },
      },
      {
        $addFields: {
          isNewCustomer: {
            $cond: [{ $eq: [{ $size: "$previousAppointments" }, 0] }, 1, 0],
          },
          isReturningCustomer: {
            $cond: [{ $gt: [{ $size: "$previousAppointments" }, 0] }, 1, 0],
          },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: getTimeGroupingFormat(timeGrouping),
              date: "$dateTime",
            },
          },
          newCustomers: { $sum: "$isNewCustomer" },
          returningCustomers: { $sum: "$isReturningCustomer" },
          totalCustomers: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
      {
        $project: {
          _id: 0,
          date: "$_id",
          newCustomers: 1,
          returningCustomers: 1,
          totalCustomers: 1,
        },
      },
    ];

    return appointments
      .aggregate<{
        date: string;
        newCustomers: number;
        returningCustomers: number;
        totalCustomers: number;
      }>(pipeline)
      .toArray();
  }

  async function getOrgGeneral(): Promise<{
    timeZone: string;
    currency: string;
  }> {
    const db = await getDbConnection();
    const general = await db
      .collection<{
        key: string;
        organizationId: string;
        value: GeneralConfiguration;
      }>(CONFIGURATION_COLLECTION_NAME)
      .findOne({ organizationId, key: "general" });

    return {
      timeZone: general?.value?.timeZone || "UTC",
      currency: general?.value?.currency || "USD",
    };
  }

  async function getOrgTimeZone(): Promise<string> {
    return (await getOrgGeneral()).timeZone;
  }

  async function getOrgCurrency(): Promise<string> {
    return (await getOrgGeneral()).currency;
  }

  async function getBookingProgressAnalytics(
    dateRange?: DateRange,
    timeGrouping: TimeGrouping = "day",
  ): Promise<{
    bookingStats: BookingStats;
    abandonmentBookingStepBreakdown: BookingStepBreakdown;
    enteredBookingStepBreakdown: BookingStepBreakdown;
    bookingStatsOverTime: BookingStatsOverTime;
    bookingConversionStats: BookingConversionStats;
  }> {
    const db = await getDbConnection();
    const collection = db.collection<BookingProgressAnalyticsDaily>(
      BOOKING_PROGRESS_ANALYTICS_DAILY_COLLECTION_NAME,
    );

    const matchFilter: Filter<BookingProgressAnalyticsDaily> = {
      organizationId,
    };

    if (dateRange?.start || dateRange?.end) {
      matchFilter.date = {};
      if (dateRange.start) matchFilter.date.$gte = dateRange.start;
      if (dateRange.end) matchFilter.date.$lte = dateRange.end;
    }

    const docs = await collection.find(matchFilter).sort({ date: 1 }).toArray();
    const timeZone = await getOrgTimeZone();
    const summary = summarizeBookingProgress(docs, timeGrouping, timeZone);

    return {
      bookingStats: summary.stats,
      abandonmentBookingStepBreakdown: summary.stoppedAt,
      enteredBookingStepBreakdown: summary.entered,
      bookingStatsOverTime: summary.overTime,
      bookingConversionStats: {
        totalConverted: summary.stats.converted,
        byType: summary.convertedTo,
        byApp: [],
      },
    };
  }

  return {
    getFinancialMetrics,
    getRecentPayments,
    getRevenueOverTime,
    getServiceDistribution,
    getCustomerData,
    getBookingProgressAnalytics,
    getOrgGeneral,
    getOrgTimeZone,
    getOrgCurrency,
    toIsoRange,
  };
}
