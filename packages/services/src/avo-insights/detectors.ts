import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInsightDetector,
  InsightCandidate,
  InsightDetectorContext,
  InsightSettings,
} from "@hacado/types/avo-insights";
import type {
  AppointmentEntity,
  AppointmentHistoryEntry,
  AppointmentOption,
  AppointmentPackage,
  CustomerPackage,
} from "@hacado/types/booking";
import { effectiveStaffDuration } from "@hacado/types/booking";
import type { Customer } from "@hacado/types/customers";
import { getAppointmentPaymentInformation } from "@hacado/utils/get-arguments";
import { fact, hiddenFact } from "@hacado/utils/insight-facts";
import { DateTime } from "luxon";
import type { Document, Filter } from "mongodb";
import { getDbConnection } from "../database";
import { createFinancialOverviewQueries } from "../financials";
import { availableInsightMaterialAssets } from "./app-materials";
import { upcomingOccasions } from "./calendar";
import {
  validateReturnAction,
  validateUnpaidAction,
} from "./core-action-validation";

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

const detectorFeatures: Record<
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

/** Bounded reads must fail rather than resolving insights from a silently truncated dataset. */
async function rows<T extends Document>(
  organizationId: string,
  collection: string,
  filter: Filter<T> = {},
  limit = 20_000,
): Promise<T[]> {
  const logger = getLoggerFactory(
    "AvoInsightDetectors",
    organizationId,
  )("queryRows");

  logger.debug({ collection, limit }, "Querying insight source records");
  const db = await getDbConnection();
  const result = await db
    .collection<T>(collection)
    .find({ ...filter, organizationId } as Filter<T>)
    .limit(limit + 1)
    .toArray();

  if (result.length > limit) {
    logger.error({ collection, limit }, "Insight dataset exceeds limit");
    throw new Error(`Insight dataset exceeds limit: ${collection}`);
  }

  logger.debug(
    { collection, count: result.length },
    "Insight source records loaded",
  );

  return result as T[];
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

  const appointments = () =>
    memo("appointments", () =>
      rows<AppointmentEntity>(ctx.organizationId, "appointments", {
        dateTime: { $gte: new Date(+ctx.now - 366 * dayMs) },
      }),
    );

  const customers = () =>
    memo("customers", () =>
      rows<Customer>(ctx.organizationId, "customers", {
        isDeleted: { $ne: true },
      }),
    );

  const apps = () =>
    memo("apps", () => ctx.services.connectedAppsService.getApps());

  const packages = () =>
    memo("packages", () =>
      rows<CustomerPackage>(ctx.organizationId, "customer-packages"),
    );

  const services = () =>
    memo("services", () =>
      rows<AppointmentOption>(ctx.organizationId, "services"),
    );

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
    const [all, people] = await Promise.all([appointments(), customers()]);
    const byCustomer = await memo("appointments-by-customer", async () => {
      const grouped = new Map<string, AppointmentEntity[]>();
      for (const appointment of all) {
        grouped.set(appointment.customerId, [
          ...(grouped.get(appointment.customerId) ?? []),
          appointment,
        ]);
      }

      return grouped;
    });

    const result: CandidateInput[] = [];
    const skipped = {
      bookingsDisabled: 0,
      noVisit: 0,
      outsideWindow: 0,
      notQualified: 0,
    };

    for (const customer of people) {
      if (customer.dontAllowBookings) {
        skipped.bookingsDisabled++;
        continue;
      }

      const related = byCustomer.get(customer._id) ?? [];
      const visits = visitHistory(related, ctx.now);
      const last = visits.at(-1);
      if (!last) {
        skipped.noVisit++;
        continue;
      }

      const sinceEnd =
        (+ctx.now - (+new Date(last.dateTime) + last.totalDuration * 60_000)) /
        dayMs;

      const upcoming = related.some(
        (a) =>
          ["confirmed", "pending"].includes(a.status) &&
          +new Date(a.dateTime) > +ctx.now,
      );

      let qualifies = false;
      if (kind === "retention" && visits.length >= 3 && !upcoming) {
        const intervals = visits
          .slice(1)
          .map(
            (a, i) =>
              (+new Date(a.dateTime) - +new Date(visits[i]!.dateTime)) / dayMs,
          )
          .filter((n) => n > 0);

        qualifies = intervals.length >= 2 && sinceEnd > 1.5 * median(intervals);
      }

      // First-visit/milestone counts require complete lifetime history, not a one-year sample.
      if (
        kind === "first-visit" &&
        (visits.length !== 1 || sinceEnd < 1 || sinceEnd > 3)
      ) {
        skipped.outsideWindow++;
        continue;
      }

      if (kind === "milestone" && sinceEnd > 7) {
        skipped.outsideWindow++;
        continue;
      }

      const lifetimeCount =
        kind === "retention"
          ? visits.length
          : await (await getDbConnection())
              .collection("appointments")
              .countDocuments({
                organizationId: ctx.organizationId,
                customerId: customer._id,
                status: "confirmed",
                dateTime: { $lte: last.dateTime },
              });

      if (kind === "first-visit") {
        qualifies = lifetimeCount === 1 && sinceEnd >= 1 && sinceEnd <= 3;
      }

      if (kind === "milestone") {
        qualifies =
          lifetimeCount > 0 && lifetimeCount % 10 === 0 && sinceEnd <= 7;
      }

      if (!qualifies) {
        skipped.notQualified++;
        continue;
      }

      result.push({
        occurrenceKey: `${customer._id}:${last._id}`,
        target: { type: "customer", customerId: customer._id },
        materials: {
          email: {
            preferredAction:
              kind === "retention" ? "send-to-target" : "create-template",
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
            lifetimeCount,
            kind === "retention"
              ? "admin.avoInsights.facts.recentVisits"
              : "admin.avoInsights.facts.visits",
            "number",
          ),
          days: fact(
            Math.floor(sinceEnd),
            "admin.avoInsights.facts.daysSinceVisit",
            "number",
          ),
          customerId: hiddenFact(customer._id),
        },
        memberIds: [...new Set(visits.map((a) => a.memberId))],
        entityRefs: [{ type: "customer", id: customer._id }],
        permissions: [{ resource: "customer", action: "read" }],
        actions: [
          {
            id: "review",
            kind: "link",
            href: `/dashboard/customers/${customer._id}/details`,
          },
          { id: "prepare", kind: "prepare", assets: ["email"] },
        ],
      });
    }

    logger.debug(
      {
        detectorId: kind,
        customerCount: people.length,
        candidateCount: result.length,
        skipped,
      },
      "Customer insight eligibility checked",
    );

    return result;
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

    const history = visitHistory(await appointments(), ctx.now).filter(
      (appointment) => +new Date(appointment.dateTime) >= +ctx.now - 90 * dayMs,
    );

    const catalog = await services();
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
              (appointment) => appointment.service?._id === service._id,
            );

            return {
              service,
              bookings,
              lastBookedAt: bookings.length
                ? +new Date(bookings.at(-1)!.dateTime)
                : 0,
            };
          })
          .filter((item) => item.bookings.length > 0)
          .sort(
            (a, b) =>
              b.bookings.length - a.bookings.length ||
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
            const duration = booking.service.duration;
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
              count: (durations.get(duration)?.count ?? 0) + 1,
              lastBookedAt: +new Date(booking.dateTime),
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
      const catalog = await services();
      const start = (await local()).startOf("day");
      const end = start.plus({ days: 6 }).endOf("day");
      const results: CandidateInput[] = [];
      let queries = 0;
      for (const service of catalog) {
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
      const grouped = new Map<string, AppointmentEntity[]>();
      for (const appointment of await appointments()) {
        if (
          appointment.status !== "canceled" ||
          +new Date(appointment.dateTime) < +since ||
          +new Date(appointment.dateTime) > +ctx.now ||
          !appointment.customerId
        ) {
          continue;
        }

        const list = grouped.get(appointment.customerId) ?? [];
        list.push(appointment);
        grouped.set(appointment.customerId, list);
      }

      const people = new Map(
        (await customers()).map((customer) => [customer._id, customer]),
      );

      return [...grouped].flatMap(([customerId, items]) => {
        const customer = people.get(customerId);
        if (!customer || items.length < 3) return [];

        return [
          {
            occurrenceKey: customerId,
            target: { type: "customer" as const, customerId },
            facts: {
              customer: fact(
                customer.name,
                "admin.avoInsights.facts.customer",
                "text",
              ),
              count: fact(
                items.length,
                "admin.avoInsights.facts.count",
                "number",
              ),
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
            memberIds: [...new Set(items.map((item) => item.memberId))],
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
      });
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
        const list = (await appointments()).filter(
          (a) =>
            a.status === "confirmed" &&
            a.totalPrice &&
            +new Date(a.dateTime) + a.totalDuration * 60_000 <=
              +ctx.now - dayMs &&
            !a.packageUsage,
        );

        for (const item of list) {
          const appointment = await ctx.services.bookingService.getAppointment(
            item._id,
          );

          if (!appointment) continue;

          const payment = getAppointmentPaymentInformation(appointment);
          if (payment.amountLeft <= 0) continue;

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
      const recent = (await appointments()).filter(
        (a) =>
          +new Date(a.dateTime) >= +ctx.now - 30 * dayMs &&
          +new Date(a.dateTime) <= +ctx.now,
      );

      const count = recent.filter((a) => a.status === "noShow").length;
      return recent.length >= 10 && count >= 3 && count / recent.length >= 0.2
        ? [
            {
              occurrenceKey: (await local()).startOf("week").toISODate()!,
              facts: {
                count: fact(count, "admin.avoInsights.facts.count", "number"),
                total: fact(
                  recent.length,
                  "admin.avoInsights.facts.total",
                  "number",
                ),
                rate: fact(
                  Math.round((count / recent.length) * 100),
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
              memberIds: [...new Set(recent.map((a) => a.memberId))],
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
      const recent = (await appointments()).filter(
        (a) =>
          +new Date(a.dateTime) >= +ctx.now - 30 * dayMs &&
          +new Date(a.dateTime) <= +ctx.now,
      );

      if (recent.length < 10) return [];

      const history = await rows<AppointmentHistoryEntry>(
        ctx.organizationId,
        "appointments-history",
        {
          type: "statusChanged",
          "data.by": "customer",
          "data.newStatus": "canceled",
          dateTime: { $gte: new Date(+ctx.now - 31 * dayMs) },
        },
      );

      const ids = new Set(
        history
          .filter((h) =>
            recent.some(
              (a) =>
                a._id === h.appointmentId &&
                a.status === "canceled" &&
                +new Date(a.dateTime) >= +new Date(h.dateTime) &&
                +new Date(a.dateTime) - +new Date(h.dateTime) <= dayMs,
            ),
          )
          .map((h) => h.appointmentId),
      );

      return ids.size >= 3
        ? [
            {
              occurrenceKey: (await local()).startOf("week").toISODate()!,
              facts: {
                count: fact(
                  ids.size,
                  "admin.avoInsights.facts.count",
                  "number",
                ),
                total: fact(
                  recent.length,
                  "admin.avoInsights.facts.total",
                  "number",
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
              memberIds: [...new Set(recent.map((a) => a.memberId))],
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
    detector("first-visit", "customers", "daily", () =>
      customerCandidates("first-visit"),
    ),
    detector("birthday", "customers", "daily", async () => {
      const now = await local();
      return (await customers()).flatMap((customer) => {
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
    detector("milestone", "customers", "daily", () =>
      customerCandidates("milestone"),
    ),
    ...(["package-renewal", "package-expiry"] as const).map((id) =>
      detector(id, "customers", "daily", async () => {
        const all = await packages();
        const people = new Map(
          (await customers()).map((customer) => [customer._id, customer]),
        );

        return all
          .filter((p) => {
            if (
              (p.expiresAt && +new Date(p.expiresAt) <= +ctx.now) ||
              !["active", "exhausted"].includes(p.status)
            ) {
              return false;
            }

            if (id === "package-expiry") {
              return (
                p.status === "active" &&
                p.remainingCredits > 0 &&
                !!p.expiresAt &&
                +new Date(p.expiresAt) <= +ctx.now + 14 * dayMs
              );
            }

            return (
              p.totalCredits > 0 &&
              p.remainingCredits / p.totalCredits <= 0.2 &&
              !all.some(
                (other) =>
                  other._id !== p._id &&
                  other.customerId === p.customerId &&
                  other.packageId === p.packageId &&
                  other.status === "active" &&
                  +new Date(other.purchasedAt) > +new Date(p.purchasedAt),
              )
            );
          })
          .map((p) => ({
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
                people.get(p.customerId)?.name ?? "",
                "admin.avoInsights.facts.customer",
                "text",
              ),
              service: fact(
                [
                  ...new Set(
                    p.items?.map((item) => item.optionName).filter(Boolean) ??
                      [],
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
    detector("gift-balance", "marketing", "daily", async () => {
      const cards = await ctx.services.giftCardsService.getGiftCards({
        limit: 1000,
        status: ["active"],
      });

      if (cards.total > 1000) {
        throw new Error("Gift card insight limit exceeded");
      }

      return cards.items
        .filter(
          (c) =>
            +new Date(c.createdAt) <= +ctx.now - 60 * dayMs &&
            c.amountLeft > 0 &&
            (!c.expiresAt || +new Date(c.expiresAt) > +ctx.now),
        )
        .map((c) => ({
          occurrenceKey: c._id,
          target: c.customerId
            ? { type: "customer", customerId: c.customerId }
            : { type: "company" },
          expiresAt: new Date(
            Math.min(
              +ctx.now + 2 * dayMs,
              c.expiresAt ? +new Date(c.expiresAt) : Infinity,
            ),
          ),
          facts: {
            code: fact(c.code ?? "", "admin.avoInsights.facts.code", "text"),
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
        }));
    }),
    detector("revenue", "growth", "weekly", async () => {
      const end = (await local()).startOf("week");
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
              ],
            },
          ]
        : [];
    }),
    detector("conversion", "growth", "weekly", async () => {
      const end = (await local()).startOf("day");
      const data = await rows<{
        organizationId: string;
        date: Date;
        metrics: { started: number; completed: number };
      }>(ctx.organizationId, "booking-progress-analytics-daily", {
        date: { $gte: end.minus({ days: 35 }).toJSDate(), $lt: end.toJSDate() },
      });

      const split = +end.minus({ days: 7 });
      const sum = (newer: boolean) =>
        data
          .filter((d) => +new Date(d.date) >= split === newer)
          .reduce(
            (a, d) => ({
              started: a.started + d.metrics.started,
              completed: a.completed + d.metrics.completed,
            }),
            { started: 0, completed: 0 },
          );

      const current = sum(true),
        baseline = sum(false);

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
      const recent = visitHistory(await appointments(), ctx.now).filter(
        (a) => +new Date(a.dateTime) >= +ctx.now - 90 * dayMs,
      );

      const existing = await rows<AppointmentPackage>(
        ctx.organizationId,
        "appointment-packages",
        { status: "active" },
      );

      return (await services()).flatMap((service) => {
        if (
          existing.some((p) => p.items.some((i) => i.serviceId === service._id))
        ) {
          return [];
        }

        const counts = new Map<string, number>();
        const matching = recent.filter((a) => a.service._id === service._id);
        matching.forEach((a) =>
          counts.set(a.customerId, (counts.get(a.customerId) ?? 0) + 1),
        );

        const count = [...counts.values()].filter((n) => n >= 3).length;
        return count >= 3
          ? [
              {
                occurrenceKey: `${service._id}:${ctx.now.getUTCFullYear()}`,
                facts: {
                  service: fact(
                    service.name,
                    "admin.avoInsights.facts.service",
                    "text",
                  ),
                  count: fact(
                    count,
                    "admin.avoInsights.facts.packageCustomers",
                    "number",
                  ),
                },
                memberIds: [...new Set(matching.map((a) => a.memberId))],
                feature: "packages" as const,
                permissions: [
                  { resource: "package" as const, action: "create" as const },
                ],
                entityRefs: [{ type: "service", id: service._id }],
                actions: [
                  {
                    id: "review",
                    kind: "link" as const,
                    href: `/dashboard/catalog/packages/new?serviceId=${service._id}`,
                  },
                ],
              },
            ]
          : [];
      });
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
