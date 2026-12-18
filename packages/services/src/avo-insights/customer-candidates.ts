import type { InsightDetectorContext } from "@hacado/types/avo-insights";
import type { AppointmentEntity } from "@hacado/types/booking";
import type { Customer } from "@hacado/types/customers";
import type { Document } from "mongodb";
import { getDbConnection } from "../database";

type Kind = "retention" | "first-visit" | "milestone";
export type CustomerCandidateRow = {
  customer: Customer;
  last: AppointmentEntity;
  visits: number;
  memberIds: string[];
};

/** Reduce visit history and eligibility in MongoDB; return only matching customers. */
export async function customerCandidateRows(
  ctx: InsightDetectorContext,
  kind: Kind,
) {
  const day = 86400000;
  const matchWindow: Document =
    kind === "first-visit"
      ? { visitCount: 1, sinceEnd: { $gte: day, $lte: 3 * day } }
      : kind === "milestone"
        ? { sinceEnd: { $lte: 7 * day } }
        : { visitCount: { $gte: 3 } };

  const stages: Document[] = [
    {
      $match: {
        organizationId: ctx.organizationId,
        status: "confirmed",
        dateTime: { $gte: new Date(+ctx.now - 366 * day), $lte: ctx.now },
        $expr: {
          $lte: [
            { $add: ["$dateTime", { $multiply: ["$totalDuration", 60000] }] },
            ctx.now,
          ],
        },
      },
    },
    {
      $setWindowFields: {
        partitionBy: "$customerId",
        sortBy: { dateTime: 1 },
        output: { previousDate: { $shift: { output: "$dateTime", by: -1 } } },
      },
    },
    { $sort: { customerId: 1, dateTime: 1 } },
    {
      $group: {
        _id: "$customerId",
        last: {
          $last: {
            _id: "$_id",
            dateTime: "$dateTime",
            totalDuration: "$totalDuration",
            service: "$service",
          },
        },
        visitCount: { $sum: 1 },
        memberHistory: { $push: "$memberId" },
        intervals: {
          $push: {
            $cond: [
              {
                $and: [
                  { $ne: ["$previousDate", null] },
                  { $gt: ["$dateTime", "$previousDate"] },
                ],
              },
              { $subtract: ["$dateTime", "$previousDate"] },
              null,
            ],
          },
        },
      },
    },
    {
      $set: {
        sinceEnd: {
          $subtract: [
            ctx.now,
            {
              $add: [
                "$last.dateTime",
                { $multiply: ["$last.totalDuration", 60000] },
              ],
            },
          ],
        },
        memberIds: {
          $reduce: {
            input: "$memberHistory",
            initialValue: [],
            in: {
              $cond: [
                { $in: ["$$this", "$$value"] },
                "$$value",
                { $concatArrays: ["$$value", ["$$this"]] },
              ],
            },
          },
        },
      },
    },
    { $match: matchWindow },
    {
      $lookup: {
        from: "customers",
        let: { customerId: "$_id" },
        pipeline: [
          {
            $match: {
              organizationId: ctx.organizationId,
              isDeleted: { $ne: true },
              dontAllowBookings: { $ne: true },
              $expr: { $eq: ["$_id", "$$customerId"] },
            },
          },
          { $limit: 1 },
        ],
        as: "customer",
      },
    },
    { $unwind: "$customer" },
  ];

  if (kind === "retention") {
    stages.push(
      {
        $set: {
          intervals: {
            $sortArray: {
              input: {
                $filter: {
                  input: "$intervals",
                  as: "interval",
                  cond: { $ne: ["$$interval", null] },
                },
              },
              sortBy: 1,
            },
          },
        },
      },
      { $match: { "intervals.1": { $exists: true } } },
      {
        $set: {
          medianInterval: {
            $let: {
              vars: {
                middle: { $floor: { $divide: [{ $size: "$intervals" }, 2] } },
              },
              in: {
                $cond: [
                  { $eq: [{ $mod: [{ $size: "$intervals" }, 2] }, 1] },
                  { $arrayElemAt: ["$intervals", "$$middle"] },
                  {
                    $avg: [
                      {
                        $arrayElemAt: [
                          "$intervals",
                          { $subtract: ["$$middle", 1] },
                        ],
                      },
                      { $arrayElemAt: ["$intervals", "$$middle"] },
                    ],
                  },
                ],
              },
            },
          },
        },
      },
      {
        $match: {
          $expr: {
            $gt: ["$sinceEnd", { $multiply: [1.5, "$medianInterval"] }],
          },
        },
      },
      {
        $lookup: {
          from: "appointments",
          let: { customerId: "$_id" },
          pipeline: [
            {
              $match: {
                organizationId: ctx.organizationId,
                status: { $in: ["confirmed", "pending"] },
                dateTime: { $gt: ctx.now },
                $expr: { $eq: ["$customerId", "$$customerId"] },
              },
            },
            { $limit: 1 },
            { $project: { _id: 1 } },
          ],
          as: "upcoming",
        },
      },
      { $match: { "upcoming.0": { $exists: false } } },
      { $set: { visits: "$visitCount" } },
    );
  } else {
    stages.push(
      {
        $lookup: {
          from: "appointments",
          let: { customerId: "$_id", lastDate: "$last.dateTime" },
          pipeline: [
            {
              $match: {
                organizationId: ctx.organizationId,
                status: "confirmed",
                $expr: {
                  $and: [
                    { $eq: ["$customerId", "$$customerId"] },
                    { $lte: ["$dateTime", "$$lastDate"] },
                  ],
                },
              },
            },
            { $count: "count" },
          ],
          as: "lifetime",
        },
      },
      {
        $set: {
          visits: { $ifNull: [{ $arrayElemAt: ["$lifetime.count", 0] }, 0] },
        },
      },
      kind === "first-visit"
        ? { $match: { visits: 1 } }
        : {
            $match: {
              visits: { $gt: 0 },
              $expr: { $eq: [{ $mod: ["$visits", 10] }, 0] },
            },
          },
    );
  }

  stages.push({
    $project: { _id: 0, customer: 1, last: 1, visits: 1, memberIds: 1 },
  });

  return (await getDbConnection())
    .collection("appointments")
    .aggregate<CustomerCandidateRow>(stages, {
      allowDiskUse: true,
      comment: `avo-customer-${kind}`,
    })
    .toArray();
}
