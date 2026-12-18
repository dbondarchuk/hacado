import type { InsightDetectorContext } from "@hacado/types/avo-insights";
import type { Customer } from "@hacado/types/customers";
import { DateTime } from "luxon";
import { getDbConnection } from "../database";

export async function conversionTotals(
  ctx: InsightDetectorContext,
  start: Date,
  split: Date,
  end: Date,
) {
  const [totals] = await (
    await getDbConnection()
  )
    .collection("booking-progress-analytics-daily")
    .aggregate<{
      currentStarted: number;
      currentCompleted: number;
      baselineStarted: number;
      baselineCompleted: number;
    }>(
      [
        {
          $match: {
            organizationId: ctx.organizationId,
            date: { $gte: start, $lt: end },
          },
        },
        {
          $group: {
            _id: null,
            currentStarted: {
              $sum: {
                $cond: [{ $gte: ["$date", split] }, "$metrics.started", 0],
              },
            },
            currentCompleted: {
              $sum: {
                $cond: [{ $gte: ["$date", split] }, "$metrics.completed", 0],
              },
            },
            baselineStarted: {
              $sum: {
                $cond: [{ $lt: ["$date", split] }, "$metrics.started", 0],
              },
            },
            baselineCompleted: {
              $sum: {
                $cond: [{ $lt: ["$date", split] }, "$metrics.completed", 0],
              },
            },
          },
        },
      ],
      { comment: "avo-conversion-totals" },
    )
    .toArray();

  return (
    totals ?? {
      currentStarted: 0,
      currentCompleted: 0,
      baselineStarted: 0,
      baselineCompleted: 0,
    }
  );
}

/** Return only customers whose recorded birthday occurs in the next week. */
export async function upcomingBirthdayCustomers(
  ctx: InsightDetectorContext,
  localNow: DateTime,
) {
  const days = new Set<number>();
  for (let i = 0; i <= 7; i++) {
    const date = localNow.startOf("day").plus({ days: i });
    days.add(date.month * 100 + date.day);
    if (date.month === 2 && date.day === 28 && date.daysInMonth === 28) {
      days.add(229);
    }
  }

  return (await getDbConnection())
    .collection("customers")
    .aggregate<Customer>(
      [
        {
          $match: {
            organizationId: ctx.organizationId,
            isDeleted: { $ne: true },
            dontAllowBookings: { $ne: true },
            dateOfBirth: { $exists: true, $ne: null },
          },
        },
        {
          $set: {
            _birthdayDate: {
              $convert: {
                input: "$dateOfBirth",
                to: "date",
                onError: null,
                onNull: null,
              },
            },
          },
        },
        { $match: { _birthdayDate: { $ne: null } } },
        {
          $match: {
            $expr: {
              $in: [
                {
                  $add: [
                    {
                      $multiply: [
                        { $month: { date: "$_birthdayDate", timezone: "UTC" } },
                        100,
                      ],
                    },
                    {
                      $dayOfMonth: { date: "$_birthdayDate", timezone: "UTC" },
                    },
                  ],
                },
                [...days],
              ],
            },
          },
        },
        { $project: { _birthdayDate: 0 } },
      ],
      { comment: "avo-upcoming-birthdays" },
    )
    .toArray();
}
