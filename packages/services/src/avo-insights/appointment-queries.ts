import type { InsightDetectorContext } from "@hacado/types/avo-insights";
import type {
  Appointment,
  AppointmentOption,
  CustomerPackage,
} from "@hacado/types/booking";
import { getDbConnection } from "../database";

const day = 86400000;

export async function packageCandidateRows(
  ctx: InsightDetectorContext,
  kind: "package-renewal" | "package-expiry",
) {
  const renewal = kind === "package-renewal";
  return (await getDbConnection())
    .collection("customer-packages")
    .aggregate<CustomerPackage & { customerName?: string }>(
      [
        {
          $match: {
            organizationId: ctx.organizationId,
            status: { $in: ["active", "exhausted"] },
            $or: [{ expiresAt: null }, { expiresAt: { $gt: ctx.now } }],
          },
        },
        renewal
          ? {
              $match: {
                totalCredits: { $gt: 0 },
                $expr: {
                  $cond: [
                    { $gt: ["$totalCredits", 0] },
                    {
                      $lte: [
                        { $divide: ["$remainingCredits", "$totalCredits"] },
                        0.2,
                      ],
                    },
                    false,
                  ],
                },
              },
            }
          : {
              $match: {
                status: "active",
                remainingCredits: { $gt: 0 },
                expiresAt: {
                  $gt: ctx.now,
                  $lte: new Date(+ctx.now + 14 * day),
                },
              },
            },
        ...(renewal
          ? [
              {
                $lookup: {
                  from: "customer-packages",
                  let: {
                    id: "$_id",
                    customer: "$customerId",
                    package: "$packageId",
                    purchased: "$purchasedAt",
                  },
                  pipeline: [
                    {
                      $match: {
                        organizationId: ctx.organizationId,
                        status: "active",
                        $expr: {
                          $and: [
                            { $ne: ["$_id", "$$id"] },
                            { $eq: ["$customerId", "$$customer"] },
                            { $eq: ["$packageId", "$$package"] },
                            { $gt: ["$purchasedAt", "$$purchased"] },
                          ],
                        },
                      },
                    },
                    { $limit: 1 },
                    { $project: { _id: 1 } },
                  ],
                  as: "newer",
                },
              },
              { $match: { "newer.0": { $exists: false } } },
            ]
          : []),
        {
          $lookup: {
            from: "customers",
            let: { id: "$customerId" },
            pipeline: [
              {
                $match: {
                  organizationId: ctx.organizationId,
                  isDeleted: { $ne: true },
                  $expr: { $eq: ["$_id", "$$id"] },
                },
              },
              { $project: { name: 1 } },
              { $limit: 1 },
            ],
            as: "person",
          },
        },
        {
          $set: {
            customerName: {
              $ifNull: [{ $arrayElemAt: ["$person.name", 0] }, ""],
            },
          },
        },
        { $project: { newer: 0, person: 0 } },
      ],
      { allowDiskUse: true, comment: `avo-package-${kind}` },
    )
    .toArray();
}

export async function packageOpportunityRows(ctx: InsightDetectorContext) {
  return (await getDbConnection())
    .collection("appointments")
    .aggregate<{
      serviceId: string;
      serviceName: string;
      count: number;
      memberIds: string[];
    }>(
      [
        {
          $match: {
            organizationId: ctx.organizationId,
            status: "confirmed",
            dateTime: { $gte: new Date(+ctx.now - 90 * day), $lte: ctx.now },
            $expr: {
              $lte: [
                {
                  $add: ["$dateTime", { $multiply: ["$totalDuration", 60000] }],
                },
                ctx.now,
              ],
            },
          },
        },
        {
          $group: {
            _id: { serviceId: "$service._id", customerId: "$customerId" },
            count: { $sum: 1 },
            memberIds: { $addToSet: "$memberId" },
          },
        },
        {
          $group: {
            _id: "$_id.serviceId",
            count: { $sum: { $cond: [{ $gte: ["$count", 3] }, 1, 0] } },
            members: { $push: "$memberIds" },
          },
        },
        { $match: { count: { $gte: 3 } } },
        {
          $lookup: {
            from: "appointment-packages",
            let: { serviceId: "$_id" },
            pipeline: [
              {
                $match: {
                  organizationId: ctx.organizationId,
                  status: "active",
                  $expr: {
                    $in: ["$$serviceId", { $ifNull: ["$items.serviceId", []] }],
                  },
                },
              },
              { $limit: 1 },
              { $project: { _id: 1 } },
            ],
            as: "existing",
          },
        },
        { $match: { "existing.0": { $exists: false } } },
        {
          $lookup: {
            from: "services",
            let: { serviceId: "$_id" },
            pipeline: [
              {
                $match: {
                  organizationId: ctx.organizationId,
                  $expr: { $eq: ["$_id", "$$serviceId"] },
                },
              },
              { $project: { name: 1 } },
              { $limit: 1 },
            ],
            as: "service",
          },
        },
        { $unwind: "$service" },
        {
          $project: {
            _id: 0,
            serviceId: "$_id",
            serviceName: "$service.name",
            count: 1,
            memberIds: {
              $sortArray: {
                input: {
                  $reduce: {
                    input: "$members",
                    initialValue: [],
                    in: { $setUnion: ["$$value", "$$this"] },
                  },
                },
                sortBy: 1,
              },
            },
          },
        },
      ],
      { allowDiskUse: true, comment: "avo-package-opportunity" },
    )
    .toArray();
}

/** Select unpaid appointments in MongoDB before returning the hydrated candidates. */
export async function unpaidAppointmentRows(ctx: InsightDetectorContext) {
  return (await getDbConnection())
    .collection("appointments")
    .aggregate<Appointment & { amountLeft: number }>(
      [
        {
          $match: {
            organizationId: ctx.organizationId,
            status: "confirmed",
            packageUsage: null,
            totalPrice: { $gt: 0 },
            dateTime: {
              $gte: new Date(+ctx.now - 366 * day),
              $lte: new Date(+ctx.now - day),
            },
            $expr: {
              $lte: [
                {
                  $add: ["$dateTime", { $multiply: ["$totalDuration", 60000] }],
                },
                new Date(+ctx.now - day),
              ],
            },
          },
        },
        {
          $lookup: {
            from: "payments",
            let: { id: "$_id" },
            pipeline: [
              {
                $match: {
                  organizationId: ctx.organizationId,
                  status: { $in: ["paid", "refunded"] },
                  type: { $nin: ["rescheduleFee", "cancellationFee"] },
                  $expr: { $eq: ["$appointmentId", "$$id"] },
                },
              },
              {
                $group: {
                  _id: null,
                  paid: {
                    $sum: {
                      $max: [
                        0,
                        {
                          $subtract: [
                            "$amount",
                            {
                              $sum: {
                                $map: {
                                  input: { $ifNull: ["$refunds", []] },
                                  as: "refund",
                                  in: "$$refund.amount",
                                },
                              },
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
              },
            ],
            as: "paymentSummary",
          },
        },
        {
          $set: {
            paid: {
              $ifNull: [{ $arrayElemAt: ["$paymentSummary.paid", 0] }, 0],
            },
          },
        },
        {
          $match: {
            $expr: {
              $gte: [
                { $multiply: [{ $subtract: ["$totalPrice", "$paid"] }, 100] },
                0.5,
              ],
            },
          },
        },
        {
          $lookup: {
            from: "customers",
            localField: "customerId",
            foreignField: "_id",
            pipeline: [
              { $match: { organizationId: ctx.organizationId } },
              { $project: { name: 1 } },
            ],
            as: "customer",
          },
        },
        {
          $lookup: {
            from: "members",
            localField: "memberId",
            foreignField: "_id",
            pipeline: [
              { $match: { organizationId: ctx.organizationId } },
              { $project: { name: 1 } },
            ],
            as: "member",
          },
        },
        {
          $set: {
            customer: { $arrayElemAt: ["$customer", 0] },
            member: { $arrayElemAt: ["$member", 0] },
            amountLeft: {
              $divide: [
                {
                  $floor: {
                    $add: [
                      {
                        $multiply: [
                          { $subtract: ["$totalPrice", "$paid"] },
                          100,
                        ],
                      },
                      0.5,
                    ],
                  },
                },
                100,
              ],
            },
          },
        },
        { $project: { paymentSummary: 0, paid: 0 } },
      ],
      { allowDiskUse: true, comment: "avo-unpaid-appointments" },
    )
    .toArray();
}

export async function capacityHistory(ctx: InsightDetectorContext) {
  return (await getDbConnection())
    .collection("appointments")
    .aggregate<{
      memberId: string;
      serviceId: string;
      service: AppointmentOption;
      duration: number;
      count: number;
      lastBookedAt: Date;
    }>(
      [
        {
          $match: {
            organizationId: ctx.organizationId,
            status: "confirmed",
            dateTime: { $gte: new Date(+ctx.now - 90 * day), $lte: ctx.now },
            $expr: {
              $lte: [
                {
                  $add: ["$dateTime", { $multiply: ["$totalDuration", 60000] }],
                },
                ctx.now,
              ],
            },
          },
        },
        {
          $group: {
            _id: {
              memberId: "$memberId",
              serviceId: "$service._id",
              duration: "$service.duration",
            },
            count: { $sum: 1 },
            lastBookedAt: { $max: "$dateTime" },
          },
        },
        {
          $lookup: {
            from: "services",
            let: { id: "$_id.serviceId" },
            pipeline: [
              {
                $match: {
                  organizationId: ctx.organizationId,
                  $expr: { $eq: ["$_id", "$$id"] },
                },
              },
              { $limit: 1 },
            ],
            as: "service",
          },
        },
        { $unwind: "$service" },
        {
          $project: {
            _id: 0,
            memberId: "$_id.memberId",
            serviceId: "$_id.serviceId",
            service: 1,
            duration: "$_id.duration",
            count: 1,
            lastBookedAt: 1,
          },
        },
      ],
      { allowDiskUse: true, comment: "avo-capacity-history" },
    )
    .toArray();
}

export async function appointmentPattern(
  ctx: InsightDetectorContext,
  kind: "no-show" | "late-cancellation",
) {
  const common = {
    organizationId: ctx.organizationId,
    dateTime: { $gte: new Date(+ctx.now - 30 * day), $lte: ctx.now },
  };

  const late = kind === "late-cancellation";
  const [row] = await (
    await getDbConnection()
  )
    .collection("appointments")
    .aggregate<{
      total: number;
      count: number;
      memberIds: string[];
    }>(
      [
        { $match: common },
        ...(late
          ? [
              {
                $lookup: {
                  from: "appointments-history",
                  let: { id: "$_id", start: "$dateTime", status: "$status" },
                  pipeline: [
                    {
                      $match: {
                        organizationId: ctx.organizationId,
                        type: "statusChanged",
                        "data.by": "customer",
                        "data.newStatus": "canceled",
                        dateTime: { $gte: new Date(+ctx.now - 31 * day) },
                        $expr: {
                          $and: [
                            { $eq: ["$appointmentId", "$$id"] },
                            { $eq: ["$$status", "canceled"] },
                            { $gte: ["$$start", "$dateTime"] },
                            {
                              $lte: [
                                { $subtract: ["$$start", "$dateTime"] },
                                day,
                              ],
                            },
                          ],
                        },
                      },
                    },
                    { $limit: 1 },
                    { $project: { _id: 1 } },
                  ],
                  as: "lateCancellation",
                },
              },
            ]
          : []),
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            count: {
              $sum: {
                $cond: [
                  late
                    ? { $gt: [{ $size: "$lateCancellation" }, 0] }
                    : { $eq: ["$status", "noShow"] },
                  1,
                  0,
                ],
              },
            },
            memberIds: { $addToSet: "$memberId" },
          },
        },
        {
          $project: {
            _id: 0,
            total: 1,
            count: 1,
            memberIds: { $sortArray: { input: "$memberIds", sortBy: 1 } },
          },
        },
      ],
      { allowDiskUse: true, comment: `avo-pattern-${kind}` },
    )
    .toArray();

  return row ?? { total: 0, count: 0, memberIds: [] };
}

export async function repeatCancellationRows(ctx: InsightDetectorContext) {
  return (await getDbConnection())
    .collection("appointments")
    .aggregate<{
      customerId: string;
      customerName: string;
      count: number;
      memberIds: string[];
    }>(
      [
        {
          $match: {
            organizationId: ctx.organizationId,
            status: "canceled",
            customerId: { $nin: [null, ""] },
            dateTime: { $gte: new Date(+ctx.now - 90 * day), $lte: ctx.now },
          },
        },
        {
          $group: {
            _id: "$customerId",
            count: { $sum: 1 },
            memberIds: { $addToSet: "$memberId" },
          },
        },
        { $match: { count: { $gte: 3 } } },
        {
          $lookup: {
            from: "customers",
            let: { id: "$_id" },
            pipeline: [
              {
                $match: {
                  organizationId: ctx.organizationId,
                  isDeleted: { $ne: true },
                  $expr: { $eq: ["$_id", "$$id"] },
                },
              },
              { $project: { name: 1 } },
              { $limit: 1 },
            ],
            as: "customer",
          },
        },
        { $unwind: "$customer" },
        {
          $project: {
            _id: 0,
            customerId: "$_id",
            customerName: "$customer.name",
            count: 1,
            memberIds: { $sortArray: { input: "$memberIds", sortBy: 1 } },
          },
        },
      ],
      { allowDiskUse: true, comment: "avo-repeat-cancellations" },
    )
    .toArray();
}
