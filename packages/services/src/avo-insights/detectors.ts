import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInsightDetector,
  InsightCandidate,
  InsightDetectorContext,
  InsightSettings,
} from "@hacado/types/avo-insights";
import type {
  AppointmentEntity,
  AppointmentOption,
} from "@hacado/types/booking";
import { effectiveStaffDuration } from "@hacado/types/booking";
import { fact, hiddenFact } from "@hacado/utils/insight-facts";
import { parseTime } from "@hacado/utils/time";
import { DateTime } from "luxon";
import { getDbConnection } from "../database";
import { createFinancialOverviewQueries } from "../financials";
import { availableInsightMaterialAssets } from "./app-materials";
import {
  appointmentPattern,
  capacityHistory,
  packageCandidateRows,
  packageOpportunityRows,
  repeatCancellationRows,
  unpaidAppointmentRows,
} from "./appointment-queries";
import { upcomingOccasions } from "./calendar";
import {
  validateGiftBalanceAction,
  validateMilestoneAction,
  validateReturnAction,
  validateUnpaidAction,
} from "./core-action-validation";
import { customerCandidateRows } from "./customer-candidates";
import {
  conversionTotals,
  upcomingBirthdayCustomers,
} from "./customer-queries";

type Context = InsightDetectorContext & { settings: InsightSettings };
type CandidateInput = Partial<InsightCandidate> &
  Pick<InsightCandidate, "occurrenceKey" | "facts">;

const detectorEvents: Record<string, string[]> = {
  tomorrow: ["appointment.*", "schedule.changed", "settings.updated", "app.*"],
  "upcoming-capacity": [
    "appointment.*",
    "schedule.changed",
    "settings.updated",
    "app.*",
  ],
  "staff-capacity": [
    "appointment.*",
    "schedule.changed",
    "settings.updated",
    "app.*",
  ],
  "repeat-cancellations": ["appointment.*", "customer.*"],
  retention: ["appointment.*", "customer.*"],
  unpaid: ["appointment.*", "payment.*", "customerPackage.*"],
  "no-show": ["appointment.statusChanged"],
  "late-cancellation": ["appointment.statusChanged"],
  "first-visit": ["appointment.*", "customer.*"],
  birthday: ["customer.*", "settings.updated"],
  milestone: ["appointment.*", "customer.*"],
  "package-renewal": ["customerPackage.*", "appointmentPackage.*"],
  "package-expiry": ["customerPackage.*", "appointmentPackage.*"],
  "gift-balance": ["giftCard.*", "payment.*"],
  revenue: [],
  conversion: [],
  "package-opportunity": ["appointmentPackage.*"],
  seasonal: ["settings.updated", "app.*"],
};

export const detectorFeatures: Record<
  string,
  NonNullable<InsightCandidate["feature"]>
> = {
  unpaid: "payments",
  "package-renewal": "packages",
  "package-expiry": "packages",
  "package-opportunity": "packages",
  "gift-balance": "giftCards",
  revenue: "financials",
  conversion: "financials",
};

const dayMs = 86_400_000;

function factDate(value: Date | string | undefined) {
  if (!value) return "";

  const date = new Date(value);
  return Number.isNaN(+date) ? "" : date.toISOString();
}

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const m = Math.floor(sorted.length / 2);
  return sorted.length
    ? sorted.length % 2
      ? sorted[m]!
      : (sorted[m - 1]! + sorted[m]!) / 2
    : 0;
}

export function visitHistory(appointments: AppointmentEntity[], now: Date) {
  return appointments
    .filter(
      (a) =>
        a.status === "confirmed" &&
        new Date(a.dateTime).getTime() + a.totalDuration * 60_000 <=
          now.getTime(),
    )
    .sort((a, b) => +new Date(a.dateTime) - +new Date(b.dateTime));
}

export function createCoreDetectors(ctx: Context): AvoInsightDetector[] {
  const cache = new Map<string, Promise<unknown>>();
  const logger = getLoggerFactory(
    "AvoInsightDetectors",
    ctx.organizationId,
  )("detect");

  function memo<T>(key: string, read: () => Promise<T>): Promise<T> {
    if (!cache.has(key)) cache.set(key, read());
    return cache.get(key)! as Promise<T>;
  }

  const general = () =>
    memo("general", () =>
      ctx.services.configurationService.getConfiguration("general"),
    );

  const apps = () =>
    memo("apps", () => ctx.services.connectedAppsService.getApps());

  const local = async () =>
    DateTime.fromJSDate(ctx.now, { zone: (await general()).timeZone });

  function detector(
    id: string,
    category: InsightCandidate["category"],
    cadence: AvoInsightDetector["cadence"],
    detect: () => Promise<CandidateInput[]>,
    validateAction?: AvoInsightDetector["validateAction"],
  ): AvoInsightDetector {
    return {
      id,
      label: `admin.avoInsights.detectors.${id}` as AvoInsightDetector["label"],
      category,
      cadence,
      feature: detectorFeatures[id],
      events: detectorEvents[id] ?? [],
      validateAction,
      async detect() {
        logger.debug({ detectorId: id }, "Core insight detector started");
        const candidates = await detect();
        logger.debug(
          {
            detectorId: id,
            count: candidates.length,
            reason: candidates.length ? "candidates_found" : "no_candidates",
          },
          "Core insight detector returned",
        );

        return candidates.map((item) => ({
          detectorId: id,
          target: { type: "company" },
          materials: { email: { preferredAction: "create-template" } },
          notifications: {
            dashboard: {
              title: { key: "admin.avoInsights.newInsight" },
              message: { key: `admin.avoInsights.detectors.${id}` },
            },
            push: {
              title: { key: "admin.avoInsights.newInsight" },
              message: { key: `admin.avoInsights.detectors.${id}` },
            },
            email: {
              title: { key: "admin.avoInsights.newInsight" },
              message: { key: `admin.avoInsights.detectors.${id}` },
            },
          },
          staleAfterMs:
            cadence === "interval"
              ? 3600000
              : cadence === "weekly"
                ? 8 * 86400000
                : 36 * 3600000,
          category,
          feature: detectorFeatures[id],
          priority: "normal",
          entityRefs: [],
          memberIds: [],
          appIds: [],
          permissions: [{ resource: "appointment", action: "read" }],
          actions: [{ id: "prepare", kind: "prepare", assets: ["email"] }],
          expiresAt: new Date(
            +ctx.now + (cadence === "weekly" ? 8 : 2) * dayMs,
          ),
          ...item,
        }));
      },
    };
  }

  const customerCandidates = async (
    kind: "retention" | "first-visit" | "milestone",
  ): Promise<CandidateInput[]> => {
    const rows = await customerCandidateRows(ctx, kind);
    return rows.map(({ customer, last, visits, memberIds }) => ({
      occurrenceKey: `${customer._id}:${last._id}`,
      target: { type: "customer" as const, customerId: customer._id },
      materials: {
        email: {
          preferredAction: "send-to-target" as const,
        },
      },
      facts: {
        customer: fact(
          customer.name,
          "admin.avoInsights.facts.customer",
          "text",
        ),
        service: fact(
          last.service?.name ?? "",
          "admin.avoInsights.facts.service",
          "text",
        ),
        lastVisit: fact(
          factDate(last.dateTime),
          "admin.avoInsights.facts.lastVisit",
          "datetime",
        ),
        visits: fact(
          visits,
          kind === "retention"
            ? "admin.avoInsights.facts.recentVisits"
            : "admin.avoInsights.facts.visits",
          "number",
        ),
        days: fact(
          Math.floor(
            (+ctx.now -
              (+new Date(last.dateTime) + last.totalDuration * 60000)) /
              dayMs,
          ),
          "admin.avoInsights.facts.daysSinceVisit",
          "number",
        ),
        customerId: hiddenFact(customer._id),
      },
      memberIds,
      entityRefs: [{ type: "customer", id: customer._id }],
      permissions: [{ resource: "customer" as const, action: "read" as const }],
      actions: [
        {
          id: "review",
          kind: "link" as const,
          href: `/dashboard/customers/${customer._id}/details`,
        },
        {
          id: "prepare",
          kind: "prepare" as const,
          assets:
            kind === "retention"
              ? ["discount" as const, "email" as const]
              : ["email" as const],
        },
      ],
    }));
  };

  const capacityCandidates = async (
    offsets: number[],
    minimum: number,
  ): Promise<CandidateInput[]> => {
    const result: CandidateInput[] = [];
    const skipped = {
      noEligibleHistory: 0,
      invalidDuration: 0,
      noAvailability: 0,
      belowThreshold: 0,
      invalidHistoricalDuration: 0,
    };

    const history = await capacityHistory(ctx);

    const catalog = [
      ...new Map(
        history.map((item) => [item.serviceId, item.service]),
      ).values(),
    ];

    const members = await ctx.services.teamService.getActiveMembers();
    if (members.length * offsets.length > 1000) {
      throw new Error("Insight availability query limit exceeded");
    }

    for (const offset of offsets) {
      const tomorrow = (await local()).plus({ days: offset }).startOf("day");
      for (const member of members) {
        const memberHistory = history.filter(
          (appointment) => appointment.memberId === member._id,
        );

        const eligible = catalog.filter(
          (service) =>
            service.name?.trim() &&
            service.staff?.some(
              (assignment) => assignment.memberId === member._id,
            ),
        );

        const ranked = eligible
          .map((service) => {
            const bookings = memberHistory.filter(
              (appointment) => appointment.serviceId === service._id,
            );

            return {
              service,
              bookings,
              bookingCount: bookings.reduce((sum, item) => sum + item.count, 0),
              lastBookedAt: bookings.reduce(
                (latest, item) =>
                  Math.max(latest, +new Date(item.lastBookedAt)),
                0,
              ),
            };
          })
          .filter((item) => item.bookings.length > 0)
          .sort(
            (a, b) =>
              b.bookingCount - a.bookingCount ||
              b.lastBookedAt - a.lastBookedAt ||
              a.service._id.localeCompare(b.service._id),
          );

        const popular = ranked[0];
        if (!popular) {
          skipped.noEligibleHistory++;
          continue;
        }

        const service = popular.service;
        let baseDuration: number | undefined;
        if (service.durationType === "fixed") baseDuration = service.duration;
        else {
          // Use the most commonly booked legal service duration, excluding addon time.
          const durations = new Map<
            number,
            { count: number; lastBookedAt: number }
          >();

          for (const booking of popular.bookings) {
            const duration = booking.duration;
            if (
              !Number.isFinite(duration) ||
              duration < service.durationMin ||
              duration > service.durationMax ||
              (duration - service.durationMin) % service.durationStep !== 0
            ) {
              skipped.invalidHistoricalDuration++;
              continue;
            }

            durations.set(duration, {
              count: (durations.get(duration)?.count ?? 0) + booking.count,
              lastBookedAt: Math.max(
                durations.get(duration)?.lastBookedAt ?? 0,
                +new Date(booking.lastBookedAt),
              ),
            });
          }

          baseDuration = [...durations].sort(
            (a, b) =>
              b[1].count - a[1].count || b[1].lastBookedAt - a[1].lastBookedAt,
          )[0]?.[0];
        }

        const duration = effectiveStaffDuration(
          baseDuration,
          service.staff?.find(
            (assignment) => assignment.memberId === member._id,
          ),
        );

        if (!duration || !Number.isFinite(duration) || duration <= 0) {
          skipped.invalidDuration++;
          continue;
        }

        logger.debug(
          { memberId: member._id, duration, date: tomorrow.toISODate() },
          "Querying capacity availability",
        );

        const available = await ctx.services.bookingService.getAvailability(
          duration,
          member._id,
          { from: tomorrow.toJSDate(), to: tomorrow.endOf("day").toJSDate() },
        );

        if (!available.length) {
          skipped.noAvailability++;
          continue;
        }

        // Select non-overlapping windows; availability contains overlapping starts.
        const starts: Date[] = [];
        for (const start of [...available].sort((a, b) => +a - +b)) {
          if (!starts.length || +start >= +starts.at(-1)! + duration * 60_000) {
            starts.push(start);
          }
        }

        if (starts.length < minimum) {
          skipped.belowThreshold++;
          continue;
        }

        result.push({
          occurrenceKey: `${member._id}:${tomorrow.toISODate()}`,
          target: { type: "member", memberId: member._id },
          facts: {
            service: fact(
              service.name,
              "admin.avoInsights.facts.service",
              "text",
            ),
            serviceId: hiddenFact(service._id),
            member: fact(member.name, "admin.avoInsights.facts.member", "text"),
            date: fact(
              tomorrow.toISODate()!,
              "admin.avoInsights.facts.date",
              "date",
            ),
            openings: hiddenFact(starts.length),
            availableTimes: fact(
              JSON.stringify(starts.map((start) => start.toISOString())),
              "admin.avoInsights.facts.availableTimes",
              "time-list",
            ),
            duration: fact(
              duration,
              "admin.avoInsights.facts.duration",
              "number",
            ),
          },
          memberIds: [member._id],
          entityRefs: [
            { type: "member", id: member._id },
            { type: "service", id: service._id },
          ],
          expiresAt: tomorrow.endOf("day").toJSDate(),
          actions: [
            {
              id: "review",
              kind: "link",
              href: `/dashboard?activeTab=calendar&member=${member._id}&date=${tomorrow.toISODate()}`,
            },
            { id: "prepare", kind: "prepare", assets: ["social", "email"] },
          ],
        });
      }
    }

    logger.debug(
      {
        detectorId:
          offsets.length === 1 && offsets[0] === 1
            ? "tomorrow"
            : "upcoming-capacity",
        memberCount: members.length,
        dayCount: offsets.length,
        candidateCount: result.length,
        skipped,
      },
      "Capacity insight eligibility checked",
    );

    return result;
  };

  const definitions = [
    detector("tomorrow", "scheduling", "interval", () =>
      capacityCandidates([1], 1),
    ),
    detector("upcoming-capacity", "scheduling", "daily", () =>
      capacityCandidates(
        Array.from({ length: 13 }, (_, i) => i + 2),
        4,
      ),
    ),
    detector("staff-capacity", "scheduling", "daily", async () => {
      const members = await ctx.services.teamService.getActiveMembers();
      const catalog = (await getDbConnection())
        .collection<AppointmentOption>("services")
        .find({
          organizationId: ctx.organizationId,
          "staff.memberId": { $in: members.map((member) => member._id) },
        })
        .batchSize(100);

      const start = (await local()).startOf("day");
      const end = start.plus({ days: 6 }).endOf("day");
      const results: CandidateInput[] = [];
      let queries = 0;
      for await (const service of catalog) {
        if (!service.name?.trim()) continue;

        const assigned = members.filter((member) =>
          service.staff?.some((a) => a.memberId === member._id),
        );

        if (assigned.length < 2) continue;

        const counts: { member: (typeof members)[number]; count: number }[] =
          [];

        for (const member of assigned) {
          const base =
            service.durationType === "fixed"
              ? service.duration
              : service.durationMin;

          const duration = effectiveStaffDuration(
            base,
            service.staff?.find((a) => a.memberId === member._id),
          );

          if (!duration || !Number.isFinite(duration) || duration <= 0) {
            continue;
          }

          if (++queries > 1000) {
            throw new Error("Insight availability query limit exceeded");
          }

          const available = await ctx.services.bookingService.getAvailability(
            duration,
            member._id,
            { from: ctx.now, to: end.toJSDate() },
          );

          const starts: Date[] = [];
          for (const item of [...available].sort((a, b) => +a - +b)) {
            if (
              !starts.length ||
              +item >= +starts.at(-1)! + duration * 60_000
            ) {
              starts.push(item);
            }
          }

          counts.push({ member, count: starts.length });
        }

        counts.sort(
          (a, b) =>
            a.count - b.count || a.member._id.localeCompare(b.member._id),
        );

        const low = counts[0],
          high = counts.at(-1);

        if (
          !low ||
          !high ||
          low.member._id === high.member._id ||
          high.count - low.count < 4 ||
          high.count < low.count * 2
        ) {
          continue;
        }

        results.push({
          occurrenceKey: service._id,
          facts: {
            service: fact(
              service.name,
              "admin.avoInsights.facts.service",
              "text",
            ),
            lowerMember: fact(
              low.member.name,
              "admin.avoInsights.facts.lowerMember",
              "text",
            ),
            lowerOpenings: fact(
              low.count,
              "admin.avoInsights.facts.lowerOpenings",
              "number",
            ),
            higherMember: fact(
              high.member.name,
              "admin.avoInsights.facts.higherMember",
              "text",
            ),
            higherOpenings: fact(
              high.count,
              "admin.avoInsights.facts.higherOpenings",
              "number",
            ),
            periodEnd: fact(
              factDate(end.toJSDate()),
              "admin.avoInsights.facts.periodEnd",
              "date",
            ),
          },
          memberIds: [low.member._id, high.member._id],
          entityRefs: [
            { type: "service", id: service._id },
            { type: "member", id: low.member._id },
            { type: "member", id: high.member._id },
          ],
          actions: [
            {
              id: "review",
              kind: "link",
              href: "/dashboard?activeTab=calendar",
            },
          ],
        });
      }

      return results;
    }),
    detector("repeat-cancellations", "operations", "daily", async () => {
      const since = new Date(+ctx.now - 90 * dayMs);
      const grouped = await repeatCancellationRows(ctx);
      return grouped.flatMap(
        ({ customerId, customerName, count, memberIds }) => {
          return [
            {
              occurrenceKey: customerId,
              target: { type: "customer" as const, customerId },
              facts: {
                customer: fact(
                  customerName,
                  "admin.avoInsights.facts.customer",
                  "text",
                ),
                count: fact(count, "admin.avoInsights.facts.count", "number"),
                periodStart: fact(
                  factDate(since),
                  "admin.avoInsights.facts.periodStart",
                  "date",
                ),
                periodEnd: fact(
                  factDate(ctx.now),
                  "admin.avoInsights.facts.periodEnd",
                  "date",
                ),
              },
              memberIds,
              entityRefs: [{ type: "customer" as const, id: customerId }],
              permissions: [
                { resource: "customer" as const, action: "read" as const },
                { resource: "appointment" as const, action: "read" as const },
              ],
              actions: [
                {
                  id: "review",
                  kind: "link" as const,
                  href: `/dashboard/customers/${customerId}/details`,
                },
              ],
            },
          ];
        },
      );
    }),
    detector(
      "retention",
      "customers",
      "daily",
      () => customerCandidates("retention"),
      validateReturnAction,
    ),
    detector(
      "unpaid",
      "operations",
      "daily",
      async () => {
        const result: CandidateInput[] = [];
        const list = await unpaidAppointmentRows(ctx);
        for (const appointment of list) {
          const item = appointment;
          const payment = { amountLeft: appointment.amountLeft };
          if (!appointment.customer) continue;

          result.push({
            occurrenceKey: item._id,
            target: {
              type: "appointment",
              appointmentId: item._id,
              customerId: item.customerId,
            },
            materials: { email: { preferredAction: "send-to-target" } },
            facts: {
              appointmentId: hiddenFact(item._id),
              customer: fact(
                appointment.customer.name,
                "admin.avoInsights.facts.customer",
                "text",
              ),
              customerId: hiddenFact(appointment.customerId),
              service: fact(
                appointment.service?.name ?? "",
                "admin.avoInsights.facts.service",
                "text",
              ),
              member: fact(
                appointment.member?.name ?? "",
                "admin.avoInsights.facts.member",
                "text",
              ),
              date: fact(
                factDate(appointment.dateTime),
                "admin.avoInsights.facts.date",
                "datetime",
              ),
              duration: fact(
                appointment.totalDuration,
                "admin.avoInsights.facts.duration",
                "number",
              ),
              ...(typeof appointment.totalPrice === "number"
                ? {
                    amount: fact(
                      appointment.totalPrice,
                      "admin.avoInsights.facts.total",
                      "currency",
                    ),
                  }
                : {}),
              balance: fact(
                payment.amountLeft,
                "admin.avoInsights.facts.balance",
                "currency",
              ),
              currency: hiddenFact((await general()).currency),
            },
            memberIds: [item.memberId],
            feature: "payments",
            permissions: [{ resource: "billing", action: "read" }],
            entityRefs: [
              { type: "appointment", id: item._id },
              { type: "customer", id: item.customerId },
            ],
            actions: [
              {
                id: "review",
                kind: "link",
                href: `/dashboard/appointments/${item._id}`,
              },
              { id: "prepare", kind: "prepare", assets: ["email"] },
            ],
          });
        }

        return result;
      },
      validateUnpaidAction,
    ),
    detector("no-show", "operations", "daily", async () => {
      const { total, count, memberIds } = await appointmentPattern(
        ctx,
        "no-show",
      );

      return total >= 10 && count >= 3 && count / total >= 0.2
        ? [
            {
              occurrenceKey: (await local()).startOf("week").toISODate()!,
              facts: {
                count: fact(count, "admin.avoInsights.facts.count", "number"),
                total: fact(total, "admin.avoInsights.facts.total", "number"),
                rate: fact(
                  Math.round((count / total) * 100),
                  "admin.avoInsights.facts.rate",
                  "percent",
                ),
                periodStart: fact(
                  factDate(new Date(+ctx.now - 30 * dayMs)),
                  "admin.avoInsights.facts.periodStart",
                  "date",
                ),
                periodEnd: fact(
                  factDate(ctx.now),
                  "admin.avoInsights.facts.periodEnd",
                  "date",
                ),
              },
              memberIds,
              actions: [
                {
                  id: "review",
                  kind: "link",
                  href: "/dashboard/settings/appointments",
                },
              ],
            },
          ]
        : [];
    }),
    detector("late-cancellation", "operations", "daily", async () => {
      const { total, count, memberIds } = await appointmentPattern(
        ctx,
        "late-cancellation",
      );

      if (total < 10) {
        logger.debug(
          {
            detectorId: "late-cancellation",
            total,
            reason: "insufficient_appointments",
          },
          "Insight skipped",
        );

        return [];
      }

      return count >= 3
        ? [
            {
              occurrenceKey: (await local()).startOf("week").toISODate()!,
              facts: {
                count: fact(count, "admin.avoInsights.facts.count", "number"),
                total: fact(total, "admin.avoInsights.facts.total", "number"),
                periodStart: fact(
                  factDate(new Date(+ctx.now - 30 * dayMs)),
                  "admin.avoInsights.facts.periodStart",
                  "date",
                ),
                periodEnd: fact(
                  factDate(ctx.now),
                  "admin.avoInsights.facts.periodEnd",
                  "date",
                ),
              },
              memberIds,
              actions: [
                {
                  id: "review",
                  kind: "link",
                  href: "/dashboard/settings/appointments",
                },
              ],
            },
          ]
        : [];
    }),
    detector(
      "first-visit",
      "customers",
      "daily",
      () => customerCandidates("first-visit"),
      async (insight, action, context) => {
        if (
          action.asset !== "email" ||
          action.kind !== "send-to-target" ||
          insight.target?.type !== "customer"
        ) {
          logger.debug(
            {
              detectorId: "first-visit",
              reason: "unsupported_action_or_target",
            },
            "Insight action rejected",
          );

          return false;
        }

        const customerId = insight.target.customerId;
        const rows = await customerCandidateRows(context, "first-visit");
        return rows.some(
          ({ customer, last }) =>
            customer._id === customerId &&
            `${customer._id}:${last._id}` === insight.occurrenceKey,
        );
      },
    ),
    detector("birthday", "customers", "daily", async () => {
      const now = await local();
      return (await upcomingBirthdayCustomers(ctx, now)).flatMap((customer) => {
        if (!customer.dateOfBirth || customer.dontAllowBookings) return [];

        const birth = DateTime.fromJSDate(new Date(customer.dateOfBirth), {
          zone: "utc",
        });

        let date = DateTime.fromObject(
          {
            year: now.year,
            month: birth.month,
            day: Math.min(
              birth.day,
              DateTime.local(now.year, birth.month).daysInMonth!,
            ),
          },
          { zone: now.zoneName! },
        );

        if (date < now.startOf("day")) date = date.plus({ years: 1 });
        if (date.diff(now.startOf("day"), "days").days > 7) return [];

        return [
          {
            occurrenceKey: `${customer._id}:${date.year}`,
            target: { type: "customer", customerId: customer._id },
            facts: {
              customer: fact(
                customer.name,
                "admin.avoInsights.facts.customer",
                "text",
              ),
              customerId: hiddenFact(customer._id),
              date: fact(
                date.toISODate()!,
                "admin.avoInsights.facts.date",
                "date",
              ),
            },
            entityRefs: [{ type: "customer", id: customer._id }],
            permissions: [{ resource: "customer", action: "update" }],
            expiresAt: date.endOf("day").toJSDate(),
          },
        ];
      });
    }),
    detector(
      "milestone",
      "customers",
      "daily",
      () => customerCandidates("milestone"),
      validateMilestoneAction,
    ),
    ...(["package-renewal", "package-expiry"] as const).map((id) =>
      detector(id, "customers", "daily", async () => {
        return (await packageCandidateRows(ctx, id)).map((p) => ({
          occurrenceKey: p._id,
          target: { type: "customer", customerId: p.customerId },
          expiresAt: new Date(
            Math.min(
              +ctx.now + 2 * dayMs,
              p.expiresAt ? +new Date(p.expiresAt) : Infinity,
            ),
          ),
          groupKey: `package:${p._id}`,
          facts: {
            name: fact(p.name, "admin.avoInsights.facts.packageName", "text"),
            customer: fact(
              p.customerName ?? "",
              "admin.avoInsights.facts.customer",
              "text",
            ),
            service: fact(
              [
                ...new Set(
                  p.items?.map((item) => item.optionName).filter(Boolean) ?? [],
                ),
              ].join(", "),
              "admin.avoInsights.facts.service",
              "text",
            ),
            purchasedAt: fact(
              factDate(p.purchasedAt),
              "admin.avoInsights.facts.purchasedAt",
              "date",
            ),
            remaining: fact(
              p.remainingCredits,
              "admin.avoInsights.facts.remaining",
              "number",
            ),
            total: fact(
              p.totalCredits,
              "admin.avoInsights.facts.total",
              "number",
            ),
            customerId: hiddenFact(p.customerId),
            expiresAt: fact(
              factDate(p.expiresAt),
              "admin.avoInsights.facts.expiresAt",
              "date",
            ),
          },
          memberIds: p.eligibleMemberIds ?? [],
          feature: "packages" as const,
          permissions: [
            { resource: "package" as const, action: "read" as const },
            { resource: "customer" as const, action: "read" as const },
          ],
          entityRefs: [
            { type: "customer", id: p.customerId },
            { type: "customer-package", id: p._id },
          ],
          actions: [
            {
              id: "review",
              kind: "link" as const,
              href: `/dashboard/customers/${p.customerId}/packages`,
            },
            {
              id: "prepare",
              kind: "prepare" as const,
              assets: ["email" as const],
            },
          ],
        }));
      }),
    ),
    detector(
      "gift-balance",
      "marketing",
      "daily",
      async () => {
        const result: CandidateInput[] = [];
        for (let offset = 0; ; ) {
          const cards = await ctx.services.giftCardsService.getGiftCards({
            limit: 100,
            offset,
            status: ["active"],
            createdAt: { end: new Date(+ctx.now - 60 * dayMs) },
            sort: [
              { id: "createdAt", desc: false },
              { id: "_id", desc: false },
            ],
          });

          result.push(
            ...cards.items
              .filter(
                (c) =>
                  +new Date(c.createdAt) <= +ctx.now - 60 * dayMs &&
                  c.amountLeft > 0 &&
                  (!c.expiresAt || +new Date(c.expiresAt) > +ctx.now),
              )
              .map((c) => ({
                occurrenceKey: c._id,
                target: c.customerId
                  ? {
                      type: "customer" as const,
                      customerId: c.customerId,
                      giftCardId: c._id,
                    }
                  : { type: "company" as const },
                ...(c.customerId
                  ? {
                      materials: {
                        email: { preferredAction: "send-to-target" as const },
                      },
                    }
                  : {}),
                expiresAt: new Date(
                  Math.min(
                    +ctx.now + 2 * dayMs,
                    c.expiresAt ? +new Date(c.expiresAt) : Infinity,
                  ),
                ),
                facts: {
                  code: fact(
                    c.code ?? "",
                    "admin.avoInsights.facts.code",
                    "text",
                  ),
                  customer: fact(
                    c.customer?.name ?? "",
                    "admin.avoInsights.facts.customer",
                    "text",
                  ),
                  balance: fact(
                    c.amountLeft,
                    "admin.avoInsights.facts.balance",
                    "currency",
                  ),
                  ...(typeof c.amount === "number"
                    ? {
                        amount: fact(
                          c.amount,
                          "admin.avoInsights.facts.amount",
                          "currency",
                        ),
                      }
                    : {}),
                  issuedAt: fact(
                    factDate(c.createdAt),
                    "admin.avoInsights.facts.issuedAt",
                    "date",
                  ),
                  expiresAt: fact(
                    factDate(c.expiresAt),
                    "admin.avoInsights.facts.expiresAt",
                    "date",
                  ),
                  days: fact(
                    Math.floor((+ctx.now - +new Date(c.createdAt)) / dayMs),
                    "admin.avoInsights.facts.ageDays",
                    "number",
                  ),
                  customerId: hiddenFact(c.customerId),
                },
                feature: "giftCards" as const,
                permissions: [
                  { resource: "giftCard" as const, action: "read" as const },
                ],
                entityRefs: [
                  { type: "gift-card", id: c._id },
                  { type: "customer", id: c.customerId },
                ],
                actions: [
                  {
                    id: "review",
                    kind: "link" as const,
                    href: `/dashboard/catalog/gift-cards/${c._id}`,
                  },
                  {
                    id: "prepare",
                    kind: "prepare" as const,
                    assets: ["email" as const],
                  },
                ],
              })),
          );

          offset += cards.items.length;
          if (!cards.items.length || offset >= cards.total) break;
        }

        return result;
      },
      validateGiftBalanceAction,
    ),
    detector("revenue", "growth", "weekly", async () => {
      const end = (await local()).startOf("week");
      // Compare scheduled staff time as well as payments. A week with materially
      // less capacity (including recorded holidays and time off) is not a
      // reliable like-for-like revenue comparison.
      const start = end.minus({ weeks: 5 });
      const allMembers = await ctx.services.teamService.getMembers({
        includeInactive: true,
      });

      // A current membership record cannot reconstruct all historical shifts.
      // Do not compare revenue across known changes to the team.
      if (
        allMembers.some((member) => {
          const createdAt = +new Date(member.createdAt);
          const inactivatedAt = member.inactivatedAt
            ? +new Date(member.inactivatedAt)
            : undefined;

          return (
            (Number.isFinite(createdAt) &&
              createdAt >= +start &&
              createdAt < +end) ||
            (member.status === "inactive" &&
              (!Number.isFinite(inactivatedAt) || inactivatedAt! >= +start) &&
              (!Number.isFinite(createdAt) || createdAt < +end))
          );
        })
      ) {
        logger.debug(
          { detectorId: "revenue", reason: "team_changed" },
          "Revenue insight skipped",
        );

        return [];
      }

      const members = allMembers.filter((member) => member.status === "active");
      if (members.length) {
        const schedules = await Promise.all(
          members.map((member) =>
            ctx.services.scheduleService.getSchedule(
              start.plus({ hours: 12 }).toJSDate(),
              end.minus({ days: 1 }).plus({ hours: 12 }).toJSDate(),
              member._id,
            ),
          ),
        );

        let recentMinutes = 0;
        let baselineMinutes = 0;
        for (const schedule of schedules) {
          for (const [date, shifts] of Object.entries(schedule)) {
            if (date < start.toISODate()! || date >= end.toISODate()!) continue;

            const minutes = shifts.reduce((sum, shift) => {
              const start = parseTime(shift.start);
              const end = parseTime(shift.end);

              return (
                sum +
                Math.max(
                  0,
                  end.hour * 60 + end.minute - start.hour * 60 - start.minute,
                )
              );
            }, 0);

            if (date >= end.minus({ weeks: 1 }).toISODate()!) {
              recentMinutes += minutes;
            } else baselineMinutes += minutes;
          }
        }

        if (
          baselineMinutes > 0 &&
          recentMinutes <= (baselineMinutes / 4) * 0.8
        ) {
          logger.debug(
            {
              detectorId: "revenue",
              reason: "reduced_capacity",
              recentMinutes,
              baselineMinutes,
            },
            "Revenue insight skipped",
          );

          return [];
        }

        logger.debug(
          { detectorId: "revenue", recentMinutes, baselineMinutes },
          "Revenue capacity comparison completed",
        );
      } else {
        logger.debug(
          { detectorId: "revenue", reason: "no_active_members" },
          "Revenue capacity comparison unavailable",
        );
      }

      const financials = createFinancialOverviewQueries(ctx.organizationId);
      const [current, baseline] = await Promise.all([
        financials.getFinancialMetrics({
          start: end.minus({ weeks: 1 }).toJSDate(),
          end: end.minus({ milliseconds: 1 }).toJSDate(),
        }),
        financials.getFinancialMetrics({
          start: end.minus({ weeks: 5 }).toJSDate(),
          end: end.minus({ weeks: 1, milliseconds: 1 }).toJSDate(),
        }),
      ]);

      const paidCount = await (await getDbConnection())
        .collection("payments")
        .countDocuments({
          organizationId: ctx.organizationId,
          status: "paid",
          paidAt: {
            $gte: end.minus({ weeks: 5 }).toJSDate(),
            $lt: end.minus({ weeks: 1 }).toJSDate(),
          },
        });

      const average = baseline.netPayments / 4;
      logger.debug(
        {
          detectorId: "revenue",
          paidCount,
          eligible:
            paidCount >= 20 &&
            average > 0 &&
            current.netPayments <= average * 0.8,
        },
        "Revenue comparison completed",
      );

      return paidCount >= 20 &&
        average > 0 &&
        current.netPayments <= average * 0.8
        ? [
            {
              occurrenceKey: end.toISODate()!,
              facts: {
                current: fact(
                  current.netPayments,
                  "admin.avoInsights.facts.current",
                  "currency",
                ),
                baseline: fact(
                  average,
                  "admin.avoInsights.facts.weeklyAverage",
                  "currency",
                ),
                currency: hiddenFact((await general()).currency),
                periodStart: fact(
                  factDate(end.minus({ weeks: 1 }).toJSDate()),
                  "admin.avoInsights.facts.periodStart",
                  "date",
                ),
                periodEnd: fact(
                  factDate(end.minus({ milliseconds: 1 }).toJSDate()),
                  "admin.avoInsights.facts.periodEnd",
                  "date",
                ),
                baselineStart: fact(
                  factDate(end.minus({ weeks: 5 }).toJSDate()),
                  "admin.avoInsights.facts.baselineStart",
                  "date",
                ),
                baselineEnd: fact(
                  factDate(end.minus({ weeks: 1, milliseconds: 1 }).toJSDate()),
                  "admin.avoInsights.facts.baselineEnd",
                  "date",
                ),
              },
              feature: "financials",
              permissions: [{ resource: "billing", action: "read" }],
              expiresAt: end.plus({ weeks: 1 }).toJSDate(),
              actions: [
                {
                  id: "review",
                  kind: "link",
                  href: "/dashboard/financials/overview",
                },
                {
                  id: "prepare",
                  kind: "prepare",
                  assets: ["discount", "email"],
                },
              ],
            },
          ]
        : [];
    }),
    detector("conversion", "growth", "weekly", async () => {
      const end = (await local()).startOf("day");
      const totals = await conversionTotals(
        ctx,
        end.minus({ days: 35 }).toJSDate(),
        end.minus({ days: 7 }).toJSDate(),
        end.toJSDate(),
      );

      const current = {
        started: totals.currentStarted,
        completed: totals.currentCompleted,
      };

      const baseline = {
        started: totals.baselineStarted,
        completed: totals.baselineCompleted,
      };

      return current.started >= 50 &&
        baseline.started >= 200 &&
        baseline.completed / baseline.started -
          current.completed / current.started >=
          0.1
        ? [
            {
              occurrenceKey: end.startOf("week").toISODate()!,
              facts: {
                current: fact(
                  Math.round((current.completed / current.started) * 100),
                  "admin.avoInsights.facts.current",
                  "percent",
                ),
                baseline: fact(
                  Math.round((baseline.completed / baseline.started) * 100),
                  "admin.avoInsights.facts.baseline",
                  "percent",
                ),
                sessions: fact(
                  current.started,
                  "admin.avoInsights.facts.sessions",
                  "number",
                ),
                periodStart: fact(
                  factDate(end.minus({ days: 7 }).toJSDate()),
                  "admin.avoInsights.facts.periodStart",
                  "date",
                ),
                periodEnd: fact(
                  factDate(end.minus({ milliseconds: 1 }).toJSDate()),
                  "admin.avoInsights.facts.periodEnd",
                  "date",
                ),
                baselineStart: fact(
                  factDate(end.minus({ days: 35 }).toJSDate()),
                  "admin.avoInsights.facts.baselineStart",
                  "date",
                ),
                baselineEnd: fact(
                  factDate(end.minus({ days: 7, milliseconds: 1 }).toJSDate()),
                  "admin.avoInsights.facts.baselineEnd",
                  "date",
                ),
              },
              feature: "financials",
              permissions: [{ resource: "billing", action: "read" }],
              actions: [
                {
                  id: "review",
                  kind: "link",
                  href: "/dashboard/financials/overview",
                },
              ],
            },
          ]
        : [];
    }),

    detector("package-opportunity", "growth", "weekly", async () => {
      return (await packageOpportunityRows(ctx)).map(
        ({ serviceId, serviceName, count, memberIds }) => ({
          occurrenceKey: `${serviceId}:${ctx.now.getUTCFullYear()}`,
          facts: {
            service: fact(
              serviceName,
              "admin.avoInsights.facts.service",
              "text",
            ),
            count: fact(
              count,
              "admin.avoInsights.facts.packageCustomers",
              "number",
            ),
          },
          memberIds,
          feature: "packages" as const,
          permissions: [
            { resource: "package" as const, action: "create" as const },
          ],
          entityRefs: [{ type: "service", id: serviceId }],
          actions: [
            {
              id: "review",
              kind: "link" as const,
              href: `/dashboard/catalog/packages/new?serviceId=${serviceId}`,
            },
          ],
        }),
      );
    }),
    detector("seasonal", "marketing", "daily", async () => {
      const config = await general();
      const occasions = upcomingOccasions({
        country: config.address?.addressCountry ?? config.country,
        region: config.address?.addressRegion,
        timeZone: config.timeZone,
        now: ctx.now,
        settings: ctx.settings,
      });

      const appAssets = await availableInsightMaterialAssets(ctx.services);
      return occasions.map((occasion) => ({
        occurrenceKey: `${occasion.country}:${occasion.region ?? ""}:${occasion.id}:${occasion.date}`,
        facts: {
          occasion: fact(
            occasion.name,
            "admin.avoInsights.facts.occasion",
            "text",
          ),
          date: fact(occasion.date, "admin.avoInsights.facts.date", "date"),
          country: fact(
            occasion.country,
            "admin.avoInsights.facts.country",
            "text",
          ),
          occasionId: hiddenFact(occasion.id),
        },
        permissions: [{ resource: "page" as const, action: "update" as const }],
        expiresAt: DateTime.fromISO(occasion.date, { zone: config.timeZone })
          .endOf("day")
          .toJSDate(),
        actions: [
          {
            id: "prepare",
            kind: "prepare" as const,
            assets: [
              "page" as const,
              "email" as const,
              "banner" as const,
              "social" as const,
              ...appAssets.map((material) => material.asset),
            ],
          },
        ],
      }));
    }),
  ];

  return definitions;
}
