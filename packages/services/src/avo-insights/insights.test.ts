import type {
  AvoInsight,
  AvoInsightDetector,
  InsightAsset,
  InsightCandidate,
  InsightExecution,
} from "@hacado/types/avo-insights";
import {
  insightFactValues,
  isInsightPreparationRunning,
  visibleInsightFacts,
} from "@hacado/types/avo-insights";
import type {
  EmailNotificationRequest,
  IServicesContainer,
} from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { getAppointmentPaymentInformation } from "@hacado/utils/get-arguments";
import { DateTime, Settings } from "luxon";
import type { Collection } from "mongodb";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, beforeEach, describe, it } from "node:test";
import { AVO_INSIGHT_EVENT_DEFINITIONS } from "../events/definitions/avo-insights/avo-insight-event-definitions";
import { avoInsightsHandler } from "../events/handlers/avo-insights-handler";
import { resolveDiscountTemplateResource } from "../template-resources/discount-resolution";
import {
  availableAppInsightActions,
  executeAppInsightAction,
  savePreparedAppAsset,
} from "./app-materials";
import { normalizeRegion, upcomingOccasions } from "./calendar";
import { createCoreDetectors, median, visitHistory } from "./detectors";
import { queueInsightEmail } from "./email-approval";
import { claimInsightEmailDispatch } from "./email-dispatch";
import {
  buildInsightEmailDraft,
  getInsightEmailAction,
  reusableInsightEmailContent,
} from "./email-materials";
import { InsightPreparationRejectedError } from "./errors";
import { runInsightExecution } from "./execution";
import {
  captureMaterialBindings,
  materialBindingFromArguments,
  mergeBindingArguments,
} from "./material-bindings";
import {
  notifyInsightPreparationOutcome,
  processInsightPreparationJob,
  queueInsightPreparation,
} from "./preparation-jobs";
import { reconcileInsightSchedulers } from "./scheduler";
import {
  AvoInsightsService,
  candidateRevision,
  canReadInsight,
  defaultInsightSettings,
  insightCollections,
  insightId,
} from "./service";
import {
  requiresInsightTemplateVariable,
  usesInsightTemplateVariable,
} from "./template-variables";

type Row = Record<string, any>;
const data: Record<string, Row[]> = {};
let aggregates: Row[] = [];
const now = new Date("2026-06-15T15:00:00Z");

// Exercise the real HTML renderer; its browser stylesheet has no role in Node.
const requireForRender = createRequire(import.meta.url);
const originalCssLoader = requireForRender.extensions[".css"];
const renderGlobals = globalThis as unknown as { React?: unknown };
const originalReact = renderGlobals.React;
const originalBillingPlans = process.env.POLAR_BILLING_PLANS;
before(() => {
  process.env.POLAR_BILLING_PLANS =
    "free:test-free,solo:test-solo,studio:test-studio";

  requireForRender.extensions[".css"] = () => {};
  // Some renderer dependencies preserve JSX and expect the classic runtime.
  renderGlobals.React = requireForRender("react");
});

after(() => {
  if (originalBillingPlans === undefined) {
    delete process.env.POLAR_BILLING_PLANS;
  } else process.env.POLAR_BILLING_PLANS = originalBillingPlans;

  if (originalCssLoader) {
    requireForRender.extensions[".css"] = originalCssLoader;
  } else delete requireForRender.extensions[".css"];

  if (originalReact) renderGlobals.React = originalReact;
  else delete renderGlobals.React;
});

function value(row: Row, path: string): any {
  return path.split(".").reduce((a, key) => a?.[key], row);
}

function matches(row: Row, filter: Row): boolean {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$and") return expected.every((f: Row) => matches(row, f));
    if (key === "$or") return expected.some((f: Row) => matches(row, f));

    if (key === "$expr") {
      const evaluate = (expression: any): any => {
        if (typeof expression === "string" && expression.startsWith("$")) {
          return value(row, expression.slice(1));
        }

        if (
          !expression ||
          typeof expression !== "object" ||
          expression instanceof Date
        ) {
          return expression;
        }

        if (expression.$multiply) {
          return expression.$multiply.reduce(
            (product: number, item: any) => product * evaluate(item),
            1,
          );
        }

        if (expression.$add) {
          return expression.$add.reduce(
            (sum: number, item: any) => sum + Number(evaluate(item)),
            0,
          );
        }

        if (expression.$lte) {
          return evaluate(expression.$lte[0]) <= evaluate(expression.$lte[1]);
        }

        if ("$literal" in expression) return expression.$literal;

        if (expression.$ifNull) {
          return (
            evaluate(expression.$ifNull[0]) ?? evaluate(expression.$ifNull[1])
          );
        }

        if (expression.$eq) {
          return evaluate(expression.$eq[0]) === evaluate(expression.$eq[1]);
        }

        throw new Error("Unsupported test expression");
      };

      return evaluate(expected);
    }

    const actual = value(row, key);
    const eq = (a: any, b: any): boolean =>
      Array.isArray(a)
        ? a.some((v) => eq(v, b))
        : a instanceof Date || b instanceof Date
          ? +new Date(a) === +new Date(b)
          : a === b;

    if (
      expected &&
      typeof expected === "object" &&
      !(expected instanceof Date)
    ) {
      return Object.entries(expected).every(([op, v]: [string, any]) => {
        if (op === "$gte") return actual >= v;
        if (op === "$gt") return actual > v;
        if (op === "$lt") return actual < v;
        if (op === "$lte") return actual <= v;
        if (op === "$ne") return !eq(actual, v);
        if (op === "$exists") return (actual !== undefined) === v;
        if (op === "$elemMatch") {
          return (
            Array.isArray(actual) &&
            actual.some((item) => matches({ item }, { item: v }))
          );
        }

        if (op === "$in") return v.some((item: any) => eq(actual, item));
        if (op === "$nin") return !v.some((item: any) => eq(actual, item));

        return eq(actual?.[op], v);
      });
    }

    return eq(actual, expected);
  });
}

function cursor(items: Row[]) {
  let selected = items;
  return {
    limit(n: number) {
      selected = selected.slice(0, n);
      return this;
    },
    skip(n: number) {
      selected = selected.slice(n);
      return this;
    },
    sort(order: Record<string, 1 | -1>) {
      selected = [...selected].sort((a, b) => {
        for (const [key, direction] of Object.entries(order)) {
          const left = value(a, key);
          const right = value(b, key);
          if (left < right) return -direction;
          if (left > right) return direction;
        }

        return 0;
      });

      return this;
    },
    batchSize() {
      return this;
    },
    async *[Symbol.asyncIterator]() {
      yield* selected;
    },
    toArray: async () => selected,
  };
}

const db = {
  collection(name: string) {
    const rows = data[name] ?? (data[name] = []);
    return {
      find: (filter: Row = {}) => {
        if (name === "services" && filter["staff.memberId"]) {
          const ids = filter["staff.memberId"].$in;
          return cursor(
            rows.filter(
              (item) =>
                item.organizationId === filter.organizationId &&
                item.staff?.some((staff: Row) => ids.includes(staff.memberId)),
            ),
          );
        }

        return cursor(rows.filter((r) => matches(r, filter)));
      },
      findOne: async (filter: Row) =>
        rows.find((r) => matches(r, filter)) ?? null,
      countDocuments: async (filter: Row) =>
        rows.filter((r) => matches(r, filter)).length,
      distinct: async (key: string, filter: Row) => [
        ...new Set(
          rows.filter((r) => matches(r, filter)).map((r) => value(r, key)),
        ),
      ],
      aggregate: (pipeline: Row[] = [], options: Row = {}) => {
        if (
          name === "booking-progress-analytics-daily" &&
          options.comment === "avo-conversion-totals"
        ) {
          const filtered = rows.filter((entry) =>
            matches(entry, pipeline[0]!.$match),
          );

          const split = pipeline[1]!.$group.currentStarted.$sum.$cond[0]
            .$gte[1] as Date;

          const totals = {
            currentStarted: 0,
            currentCompleted: 0,
            baselineStarted: 0,
            baselineCompleted: 0,
          };

          for (const entry of filtered) {
            const prefix =
              +new Date(entry.date) >= +split ? "current" : "baseline";

            totals[
              `${prefix}Started` as "currentStarted" | "baselineStarted"
            ] += entry.metrics.started;

            totals[
              `${prefix}Completed` as "currentCompleted" | "baselineCompleted"
            ] += entry.metrics.completed;
          }

          return cursor(filtered.length ? [totals] : []);
        }

        if (
          name === "customers" &&
          options.comment === "avo-upcoming-birthdays"
        ) {
          const allowed: number[] = pipeline[3]!.$match.$expr.$in[1];
          return cursor(
            rows.filter((customer) => {
              if (
                customer.organizationId !==
                  pipeline[0]!.$match.organizationId ||
                customer.isDeleted ||
                customer.dontAllowBookings ||
                !customer.dateOfBirth
              ) {
                return false;
              }

              const date = new Date(customer.dateOfBirth);
              return (
                !Number.isNaN(+date) &&
                allowed.includes(
                  (date.getUTCMonth() + 1) * 100 + date.getUTCDate(),
                )
              );
            }),
          );
        }

        if (
          name === "customer-packages" &&
          options.comment?.startsWith("avo-package-package-")
        ) {
          const renewal = options.comment === "avo-package-package-renewal";
          const at = pipeline[0]!.$match.$or[1].expiresAt.$gt as Date;
          return cursor(
            rows.flatMap((pkg) => {
              if (
                pkg.organizationId !== pipeline[0]!.$match.organizationId ||
                (pkg.expiresAt && +new Date(pkg.expiresAt) <= +at) ||
                !["active", "exhausted"].includes(pkg.status)
              ) {
                return [];
              }

              const qualifies = renewal
                ? pkg.totalCredits > 0 &&
                  pkg.remainingCredits / pkg.totalCredits <= 0.2 &&
                  !rows.some(
                    (other) =>
                      other._id !== pkg._id &&
                      other.customerId === pkg.customerId &&
                      other.packageId === pkg.packageId &&
                      other.status === "active" &&
                      +new Date(other.purchasedAt) > +new Date(pkg.purchasedAt),
                  )
                : pkg.status === "active" &&
                  pkg.remainingCredits > 0 &&
                  pkg.expiresAt &&
                  +new Date(pkg.expiresAt) <= +at + 14 * 86400000;

              const person = (data.customers ?? []).find(
                (item) =>
                  item._id === pkg.customerId &&
                  item.organizationId === pkg.organizationId &&
                  !item.isDeleted,
              );

              return qualifies
                ? [{ ...pkg, customerName: person?.name ?? "" }]
                : [];
            }),
          );
        }

        if (
          name === "appointments" &&
          options.comment === "avo-package-opportunity"
        ) {
          const recent = rows.filter((item) =>
            matches(item, pipeline[0]!.$match),
          );

          return cursor(
            (data.services ?? []).flatMap((service) => {
              if (
                service.organizationId !== pipeline[0]!.$match.organizationId ||
                (data["appointment-packages"] ?? []).some(
                  (pkg) =>
                    pkg.organizationId === service.organizationId &&
                    pkg.status === "active" &&
                    pkg.items?.some(
                      (item: Row) => item.serviceId === service._id,
                    ),
                )
              ) {
                return [];
              }

              const matching = recent.filter(
                (item) => item.service?._id === service._id,
              );

              const counts = new Map<string, number>();
              for (const item of matching) {
                counts.set(
                  item.customerId,
                  (counts.get(item.customerId) ?? 0) + 1,
                );
              }

              const count = [...counts.values()].filter((n) => n >= 3).length;
              return count >= 3
                ? [
                    {
                      serviceId: service._id,
                      serviceName: service.name,
                      count,
                      memberIds: [
                        ...new Set(matching.map((item) => item.memberId)),
                      ],
                    },
                  ]
                : [];
            }),
          );
        }

        if (
          name === "appointments" &&
          options.comment === "avo-unpaid-appointments"
        ) {
          const match = pipeline[0]!.$match;
          return cursor(
            rows.flatMap((item) => {
              if (
                item.organizationId !== match.organizationId ||
                item.status !== "confirmed" ||
                item.packageUsage ||
                !item.totalPrice ||
                +new Date(item.dateTime) < +new Date(match.dateTime.$gte) ||
                +new Date(item.dateTime) + item.totalDuration * 60000 >
                  +new Date(match.dateTime.$lte)
              ) {
                return [];
              }

              const payments = (data.payments ?? []).filter(
                (payment) =>
                  payment.organizationId === item.organizationId &&
                  payment.appointmentId === item._id,
              );

              const amountLeft = getAppointmentPaymentInformation({
                ...item,
                payments,
              } as any).amountLeft;

              return amountLeft > 0
                ? [
                    {
                      ...item,
                      customer: { name: "Sam" },
                      member: { name: "Alex" },
                      amountLeft,
                    },
                  ]
                : [];
            }),
          );
        }

        if (
          name === "appointments" &&
          options.comment === "avo-capacity-history"
        ) {
          const groups = new Map<string, Row>();
          for (const item of rows.filter((entry) =>
            matches(entry, pipeline[0]!.$match),
          )) {
            const key = JSON.stringify([
              item.memberId,
              item.service?._id,
              item.service?.duration,
            ]);

            const service = (data.services ?? []).find(
              (entry) =>
                entry._id === item.service?._id &&
                entry.organizationId === item.organizationId,
            );

            if (!service) continue;

            const group = groups.get(key) ?? {
              memberId: item.memberId,
              serviceId: item.service?._id,
              service,
              duration: item.service?.duration,
              count: 0,
              lastBookedAt: item.dateTime,
            };

            group.count++;
            if (+new Date(item.dateTime) > +new Date(group.lastBookedAt)) {
              group.lastBookedAt = item.dateTime;
            }

            groups.set(key, group);
          }

          return cursor([...groups.values()]);
        }

        if (
          name === "appointments" &&
          options.comment?.startsWith("avo-pattern-")
        ) {
          const recent = rows.filter((item) =>
            matches(item, pipeline[0]!.$match),
          );

          const late = options.comment === "avo-pattern-late-cancellation";
          const count = recent.filter((item) =>
            late
              ? item.status === "canceled" &&
                (data["appointments-history"] ?? []).some(
                  (history) =>
                    history.organizationId === item.organizationId &&
                    history.appointmentId === item._id &&
                    history.type === "statusChanged" &&
                    history.data?.by === "customer" &&
                    history.data?.newStatus === "canceled" &&
                    +new Date(history.dateTime) >=
                      +new Date(
                        pipeline[1]!.$lookup.pipeline[0].$match.dateTime.$gte,
                      ) &&
                    +new Date(item.dateTime) >= +new Date(history.dateTime) &&
                    +new Date(item.dateTime) - +new Date(history.dateTime) <=
                      86400000,
                )
              : item.status === "noShow",
          ).length;

          return cursor(
            recent.length
              ? [
                  {
                    count,
                    total: recent.length,
                    memberIds: [
                      ...new Set(recent.map((item) => item.memberId)),
                    ],
                  },
                ]
              : [],
          );
        }

        if (
          name === "appointments" &&
          options.comment === "avo-repeat-cancellations"
        ) {
          const groups = new Map<string, Row[]>();
          for (const item of rows.filter((entry) =>
            matches(entry, pipeline[0]!.$match),
          )) {
            groups.set(item.customerId, [
              ...(groups.get(item.customerId) ?? []),
              item,
            ]);
          }

          return cursor(
            [...groups].flatMap(([customerId, items]) => {
              const customer = (data.customers ?? []).find(
                (item) =>
                  item._id === customerId &&
                  item.organizationId === pipeline[0]!.$match.organizationId &&
                  !item.isDeleted,
              );

              return customer && items.length >= 3
                ? [
                    {
                      customerId,
                      customerName: customer.name,
                      count: items.length,
                      memberIds: [
                        ...new Set(items.map((item) => item.memberId)),
                      ],
                    },
                  ]
                : [];
            }),
          );
        }

        if (
          name === "appointments" &&
          options.comment?.startsWith("avo-customer-")
        ) {
          const kind = options.comment.slice("avo-customer-".length);
          const at = pipeline[0]!.$match.dateTime.$lte as Date;
          const result: Row[] = [];
          for (const customer of data.customers ?? []) {
            if (
              customer.organizationId !== pipeline[0]!.$match.organizationId ||
              customer.isDeleted ||
              customer.dontAllowBookings
            ) {
              continue;
            }

            const related = rows.filter(
              (item) =>
                item.organizationId === customer.organizationId &&
                item.customerId === customer._id &&
                +new Date(item.dateTime) >= +at - 366 * 86400000,
            );

            const visits = visitHistory(related as any, at);
            const last = visits.at(-1);
            if (!last) continue;

            const since =
              (+at - (+new Date(last.dateTime) + last.totalDuration * 60000)) /
              86400000;

            let count = visits.length;
            if (kind === "retention") {
              const intervals = visits
                .slice(1)
                .map(
                  (item, i) =>
                    (+new Date(item.dateTime) -
                      +new Date(visits[i]!.dateTime)) /
                    86400000,
                )
                .filter((n) => n > 0);

              if (
                visits.length < 3 ||
                intervals.length < 2 ||
                since <= 1.5 * median(intervals) ||
                related.some(
                  (item) =>
                    ["confirmed", "pending"].includes(item.status) &&
                    +new Date(item.dateTime) > +at,
                )
              ) {
                continue;
              }
            } else {
              if (
                kind === "first-visit" &&
                (visits.length !== 1 || since < 1 || since > 3)
              ) {
                continue;
              }

              if (kind === "milestone" && since > 7) continue;

              count = rows.filter(
                (item) =>
                  item.organizationId === customer.organizationId &&
                  item.customerId === customer._id &&
                  item.status === "confirmed" &&
                  +new Date(item.dateTime) <= +new Date(last.dateTime),
              ).length;

              if (
                kind === "first-visit"
                  ? count !== 1
                  : count === 0 || count % 10 !== 0
              ) {
                continue;
              }
            }

            result.push({
              customer,
              last,
              visits: count,
              memberIds: [...new Set(visits.map((item) => item.memberId))],
            });
          }

          return cursor(result);
        }

        return cursor(
          name === "waitlist"
            ? [{ paginatedResults: rows, totalCount: [{ count: rows.length }] }]
            : [aggregates.shift() ?? {}],
        );
      },
      async insertOne(row: Row) {
        if (rows.some((r) => r._id === row._id)) {
          throw Object.assign(new Error("Duplicate"), { code: 11000 });
        }

        rows.push(structuredClone(row));
      },
      async updateOne(filter: Row, update: Row, options: Row = {}) {
        let found = rows.find((r) => matches(r, filter));
        if (!found && options.upsert) {
          found = { ...filter, ...update.$setOnInsert };
          rows.push(found!);
        }

        if (!found) return { modifiedCount: 0 };

        Object.assign(found, structuredClone(update.$set ?? {}));
        for (const key of Object.keys(update.$unset ?? {})) delete found[key];
        return { modifiedCount: 1 };
      },
      async updateMany(filter: Row, update: Row) {
        for (const row of rows.filter((r) => matches(r, filter))) {
          Object.assign(row, structuredClone(update.$set));
        }
      },
    };
  },
};

// Exercise real Mongo query construction without requiring external infrastructure.
process.env.NODE_ENV = "development";
process.env.MONGODB_URI = "mongodb://test.invalid";
(globalThis as any)._mongoClient = { connect: async () => ({ db: () => db }) };

const organizationId = "org";
const general = {
  name: "Studio",
  country: "CA",
  timeZone: "America/Toronto",
  currency: "CAD",
};

let apps: Row[] = [];
let availability: Date[] = [];
let requestedDuration = 0;
let stillFree = true;
let revenueSchedule: Record<string, { start: string; end: string }[]> = {};
let revenueMembers: Row[] = [
  { _id: "member", status: "active", createdAt: new Date("2020-01-01") },
];

const leases = new Map<string, string>();
const services = {
  get avoInsightsService(): AvoInsightsService {
    return new AvoInsightsService(
      organizationId,
      this as unknown as IServicesContainer,
    );
  },
  eventService: { emit: async () => {} },
  scheduleService: { getSchedule: async () => revenueSchedule },
  configurationService: { getConfiguration: async () => general },
  organizationService: { getOrganization: async () => ({ feesExempt: true }) },
  teamService: {
    getMembers: async () => revenueMembers,
    getActiveMembers: async () => [
      {
        _id: "member",
        name: "Alex",
        role: "owner",
        status: "active",
        userId: "user",
        organizationId,
      },
    ],
    getMemberById: async () => ({
      _id: "member",
      role: "owner",
      status: "active",
    }),
  },
  connectedAppsService: {
    invokeAppsByScope: async () => [],
    getApps: async () => apps,
    getApp: async (id: string) => apps.find((app) => app._id === id),
    getAppMetadata: (name: string) =>
      apps.find((app) => app.name === name)?.metadata,
    getAppsByScope: async (scope: string) =>
      apps.filter((app) => app.scopes?.includes(scope)),
    getAppService: async (id: string) => ({
      service: apps.find((app) => app._id === id)?.provider,
    }),
    getAppServiceProps: () => ({ getDbConnection: async () => db }),
  },
  bookingService: {
    getAvailability: async (duration: number) => {
      requestedDuration = duration;
      return availability;
    },
    verifyTimeAvailability: async () => stillFree,
    getAppointment: async (id: string) => {
      const a = data.appointments?.find((r) => r._id === id);
      return a
        ? {
            ...a,
            customer: { name: "Sam", email: "sam@example.com" },
            payments: [],
          }
        : null;
    },
  },
  giftCardsService: {
    getGiftCards: async () => ({
      items: data["gift-cards"] ?? [],
      total: (data["gift-cards"] ?? []).length,
    }),
  },
  redisClient: {
    set: async (key: string, token: string) => {
      if (leases.has(key)) return null;

      leases.set(key, token);
      return "OK";
    },
    get: async (key: string) => leases.get(key),
    eval: async (_script: string, _n: number, key: string, token: string) => {
      if (leases.get(key) === token) leases.delete(key);
    },
  },
  dashboardNotificationsService: { publishNotification: async () => {} },
} as unknown as IServicesContainer;

function row(fields: Row): Row {
  return { organizationId, ...fields };
}

function appointment(
  id: string,
  days: number,
  customerId = "customer",
  status = "confirmed",
) {
  return row({
    _id: id,
    customerId,
    memberId: "member",
    status,
    dateTime: new Date(+now - days * 86_400_000),
    totalDuration: 60,
    totalPrice: 90,
    service: { _id: "service" },
  });
}

const context = () => ({
  organizationId,
  services,
  now,
  settings: { ...defaultInsightSettings, enabled: true },
});

async function detect(id: string) {
  const detector = createCoreDetectors(context()).find(
    (detector) => detector.id === id,
  );

  assert.ok(detector);
  return detector.detect(context());
}

beforeEach(() => {
  Object.keys(data).forEach((k) => delete data[k]);
  apps = [];
  availability = [];
  requestedDuration = 0;
  stillFree = true;
  aggregates = [];
  revenueMembers = [
    { _id: "member", status: "active", createdAt: new Date("2020-01-01") },
  ];

  leases.clear();
});

describe("insight access", () => {
  it("reloads membership and rejects a different organization", async () => {
    const actor = {
      id: "user",
      organizationId,
      memberId: "member",
      memberStatus: "active",
      role: "owner",
      subscriptionStatus: "active",
      subscriptionPlanTier: "studio",
    } as SessionUser;

    const scoped = {
      ...services,
      teamService: {
        ...services.teamService,
        getMemberById: async () => ({
          _id: "member",
          userId: "user",
          organizationId,
          role: "owner",
          status: "active",
        }),
      },
    } as unknown as IServicesContainer;

    const service = new AvoInsightsService(organizationId, scoped);
    const result = await service.getAccessForUser(actor);
    assert.equal(result.service, service);
    assert.equal(result.access.user.memberRole, "owner");
    await assert.rejects(
      service.getAccessForUser({ ...actor, organizationId: "other" }),
      /Unauthorized/,
    );

    await assert.rejects(
      service.getAccessForUser({ ...actor, memberStatus: "inactive" }),
      /Unauthorized/,
    );
  });
});

describe("insight defaults and discovery", () => {
  it("renders app facts without registering keys and retains hidden values for actions", () => {
    const facts = {
      customAppMetric: {
        value: 0,
        label: "app.custom.metric",
        format: "number" as const,
      },
      description: { value: "Example", label: "A custom label" },
      internalId: { value: "internal-id", isVisible: false },
      absent: { value: "", isVisible: true },
    };

    assert.deepEqual(
      visibleInsightFacts(facts).map(([key]) => key),
      ["customAppMetric", "description"],
    );

    assert.deepEqual(insightFactValues(facts), {
      customAppMetric: 0,
      description: "Example",
      internalId: "internal-id",
      absent: "",
    });
  });

  it("enables organizations by default and preserves saved opt-outs", async () => {
    const previous = process.env.AVO_INSIGHTS_ENABLED;
    const previousIds = process.env.AVO_INSIGHTS_ORGANIZATIONS;
    try {
      delete process.env.AVO_INSIGHTS_ENABLED;
      delete process.env.AVO_INSIGHTS_ORGANIZATIONS;
      const service = new AvoInsightsService(organizationId, services);
      assert.equal((await service.settings()).enabled, true);
      data[insightCollections.settings] = [
        row({ ...defaultInsightSettings, enabled: false }),
      ];

      assert.equal((await service.settings()).enabled, false);
      data[insightCollections.settings] = [];
      process.env.AVO_INSIGHTS_ENABLED = "false";
      assert.equal((await service.settings()).enabled, false);
      process.env.AVO_INSIGHTS_ORGANIZATIONS = organizationId;
      assert.equal((await service.settings()).enabled, true);
    } finally {
      if (previous === undefined) delete process.env.AVO_INSIGHTS_ENABLED;
      else process.env.AVO_INSIGHTS_ENABLED = previous;

      if (previousIds === undefined) {
        delete process.env.AVO_INSIGHTS_ORGANIZATIONS;
      } else process.env.AVO_INSIGHTS_ORGANIZATIONS = previousIds;
    }
  });

  it("discovers installed organizations and removes opted-out schedulers", async () => {
    const previous = process.env.AVO_INSIGHTS_ENABLED;
    const previousIds = process.env.AVO_INSIGHTS_ORGANIZATIONS;
    try {
      delete process.env.AVO_INSIGHTS_ENABLED;
      delete process.env.AVO_INSIGHTS_ORGANIZATIONS;
      data.organizations = [
        { _id: "new-org", isInstalled: true },
        { _id: "disabled-org", isInstalled: true },
      ];

      data[insightCollections.settings] = [
        {
          organizationId: "disabled-org",
          ...defaultInsightSettings,
          enabled: false,
        },
      ];

      const scheduled: string[] = [];
      const removed: string[] = [];
      await reconcileInsightSchedulers((id) => {
        const scoped = {
          jobService: {
            scheduleRepeatableJob: async () => {
              scheduled.push(id);
            },
            removeRepeatableJob: async () => {
              removed.push(id);
            },
          },
        } as unknown as IServicesContainer;

        scoped.avoInsightsService = new AvoInsightsService(id, scoped);
        return scoped;
      });

      assert.deepEqual(scheduled, ["new-org"]);
      assert.deepEqual(removed, ["disabled-org"]);
    } finally {
      if (previous === undefined) delete process.env.AVO_INSIGHTS_ENABLED;
      else process.env.AVO_INSIGHTS_ENABLED = previous;

      if (previousIds === undefined) {
        delete process.env.AVO_INSIGHTS_ORGANIZATIONS;
      } else process.env.AVO_INSIGHTS_ORGANIZATIONS = previousIds;
    }
  });
});

describe("holiday calendar", () => {
  it("selects July 1 in Canada and July 4 in the US", () => {
    const input = {
      timeZone: "America/Toronto",
      now: new Date("2026-06-20T14:00Z"),
      settings: { ...defaultInsightSettings, enabled: true },
    };

    assert.equal(
      upcomingOccasions({ ...input, country: "CA" }).find(
        (o) => o.id === "national-day",
      )?.date,
      "2026-07-01",
    );

    assert.equal(
      upcomingOccasions({ ...input, country: "US" }).find(
        (o) => o.id === "national-day",
      )?.date,
      "2026-07-04",
    );
  });

  it("uses the actual occasion once even when the observed day differs", () => {
    const result = upcomingOccasions({
      country: "US",
      now: new Date("2026-06-20T14:00Z"),
      timeZone: "America/New_York",
      settings: defaultInsightSettings,
    });

    assert.equal(result.filter((o) => o.id === "national-day").length, 1);
    assert.equal(
      result.find((o) => o.id === "national-day")?.date,
      "2026-07-04",
    );
  });

  it("normalizes provinces and states and falls back when unknown", () => {
    assert.equal(normalizeRegion("CA", "Ontario"), "ON");
    assert.equal(normalizeRegion("US", "US-CA"), "CA");
    assert.equal(normalizeRegion("CA", "Unknown"), undefined);
  });

  it("handles year boundaries, disabled occasions and the business date", () => {
    const base = {
      country: "CA",
      timeZone: "America/Toronto",
      now: new Date("2026-12-31T23:30Z"),
      settings: defaultInsightSettings,
    };

    assert.equal(
      upcomingOccasions(base).find((o) => o.id === "new-year")?.date,
      "2027-01-01",
    );

    assert.equal(
      upcomingOccasions({
        ...base,
        settings: {
          ...defaultInsightSettings,
          insights: {
            ...defaultInsightSettings.insights,
            seasonal: {
              ...defaultInsightSettings.insights.seasonal,
              disabledOccasions: ["new-year"],
            },
          },
        },
      }).length,
      0,
    );

    assert.deepEqual(upcomingOccasions({ ...base, country: "UNKNOWN" }), []);
  });
});

describe("core insight detectors", () => {
  it("keeps disabled core and app detectors in the settings registry only", async () => {
    apps = [
      row({
        _id: "registry-install",
        name: "waitlist",
        status: "connected",
        scopes: ["avo-insight-provider"],
        provider: {
          getInsightDetectors: () => [
            {
              id: "waitlist",
              cadence: "daily",
              events: [],
              detect: async () => [],
            },
          ],
        },
      }),
    ];

    const service = new AvoInsightsService(organizationId, services);
    service.settings = async () => ({
      ...defaultInsightSettings,
      insights: {
        seasonal: {
          ...defaultInsightSettings.insights.seasonal,
          disable: true,
        },
        "app:registry-install:waitlist": { disable: true },
      },
    });

    const enabled = await service.detectors(now);
    const registry = await service.detectors(now, true);
    for (const id of ["seasonal", "app:registry-install:waitlist"]) {
      assert.ok(!enabled.some((detector) => detector.id === id));
      assert.ok(registry.some((detector) => detector.id === id));
    }
  });

  it("pauses capacity insights without disabling waitlist providers", async () => {
    apps = [
      row({
        _id: "waitlist-install",
        name: "waitlist",
        status: "connected",
        scopes: ["avo-insight-provider"],
        provider: {
          getInsightDetectors: () => [
            {
              id: "waitlist",
              cadence: "interval",
              events: ["appointment.*"],
              detect: async () => [],
            },
          ],
        },
      }),
    ];

    const registered = await new AvoInsightsService(
      organizationId,
      services,
    ).detectors(now);

    assert.ok(!registered.some((detector) => detector.id === "tomorrow"));
    assert.ok(
      !registered.some((detector) => detector.id === "upcoming-capacity"),
    );

    assert.ok(registered.some((detector) => detector.id === "staff-capacity"));
    assert.ok(
      registered.some(
        (detector) => detector.id === "app:waitlist-install:waitlist",
      ),
    );
  });

  it("routes declared provider events without a core app-name allowlist", async () => {
    const queued: unknown[] = [];
    const app = row({
      _id: "custom-install",
      name: "custom-provider",
      status: "connected",
      scopes: ["avo-insight-provider"],
      provider: {
        getInsightDetectors: () => [
          {
            id: "custom-opportunity",
            cadence: "daily",
            events: ["customExtension.record.*", "customExtension.ready"],
            detect: async () => [],
          },
        ],
      },
    });

    apps = [app];
    const scoped = {
      ...services,
      jobService: { scheduleJob: async (job: unknown) => queued.push(job) },
    } as unknown as IServicesContainer;

    scoped.avoInsightsService = new AvoInsightsService(organizationId, scoped);
    for (const type of [
      "customExtension.record.updated",
      "customExtension.ready",
      "unrelated.updated",
      "avoInsight.detected",
    ]) {
      await avoInsightsHandler.run({
        envelope: { organizationId, type },
        services: scoped,
      } as Parameters<typeof avoInsightsHandler.run>[0]);
    }

    assert.deepEqual(
      queued.map(
        (job) => (job as { payload: { event: string } }).payload.event,
      ),
      ["customExtension.record.updated", "customExtension.ready"],
    );
  });

  it("excludes financial and other paid detectors before reading their feature data", async () => {
    for (const status of ["active", "canceled"]) {
      const gated = new AvoInsightsService(organizationId, {
        ...services,
        organizationService: {
          getOrganization: async () => ({
            feesExempt: false,
            polarSubscriptionStatus: status,
            polarSubscriptionProductId: "test-free",
          }),
        },
      } as unknown as IServicesContainer);

      const detectors = await gated.detectors(now);
      assert.ok(
        !detectors.some((d) => ["revenue", "conversion"].includes(d.id)),
      );

      assert.ok(!detectors.some((d) => d.feature));
    }
  });

  it("only exposes team comparison when the subscription allows multiple users", async () => {
    for (const availableUsers of [1, 5]) {
      const service = new AvoInsightsService(organizationId, {
        ...services,
        organizationService: {
          getOrganization: async () => ({
            feesExempt: false,
            polarSubscriptionStatus: "active",
            polarSubscriptionProductId: "test-free",
            availableUsers,
          }),
        },
      } as unknown as IServicesContainer);

      for (const includeDisabled of [false, true]) {
        const detectors = await service.detectors(now, includeDisabled);
        assert.equal(
          detectors.some((detector) => detector.id === "staff-capacity"),
          availableUsers > 1,
        );
      }
    }
  });

  it("uses provider metadata to reject unavailable app tiers before loading a provider", async () => {
    let loads = 0;
    const scoped = {
      ...services,
      organizationService: {
        getOrganization: async () => ({
          polarSubscriptionStatus: "active",
          polarSubscriptionProductId: "test-free",
        }),
      },
      connectedAppsService: {
        ...services.connectedAppsService,
        getAppMetadata: () => ({
          target: "company",
          minimumPlanTier: "studio",
        }),
        getAppsByScope: async () => [
          row({ _id: "premium", name: "custom-premium", status: "connected" }),
        ],
        getAppService: async () => {
          loads++;
          throw new Error("Must not load");
        },
      },
    } as unknown as IServicesContainer;

    const detectors = await new AvoInsightsService(
      organizationId,
      scoped,
    ).detectors(now);

    assert.ok(!detectors.some((detector) => detector.id.startsWith("app:")));
    assert.equal(loads, 0);
  });

  it("gates app detectors by feature before invoking detect", async () => {
    let calls = 0;
    const appService = {
      getInsightDetectors: () => [
        {
          id: "paid",
          feature: "financials",
          cadence: "daily",
          events: [],
          detect: async () => {
            calls++;
            return [];
          },
        },
      ],
    };

    const gated = new AvoInsightsService(organizationId, {
      ...services,
      organizationService: {
        getOrganization: async () => ({
          feesExempt: false,
          polarSubscriptionStatus: "active",
          polarSubscriptionProductId: "test-free",
        }),
      },
      connectedAppsService: {
        ...services.connectedAppsService,
        getAppsByScope: async () => [
          { _id: "extension", name: "unknown-app", status: "connected" },
        ],
        getAppService: async () => ({ service: appService }),
      },
    } as unknown as IServicesContainer);

    for (const detector of await gated.detectors(now)) {
      if (detector.id.includes("extension")) await detector.detect(context());
    }

    assert.equal(calls, 0);
  });

  it("registers eighteen distinct core detectors without AI", () => {
    assert.equal(
      new Set(createCoreDetectors(context()).map((d) => d.id)).size,
      18,
    );
  });

  it("finds upcoming capacity only when four non-overlapping slots fit", async () => {
    data.services = [
      row({
        _id: "service",
        name: "Treatment",
        durationType: "fixed",
        duration: 60,
        staff: [{ memberId: "member" }],
      }),
    ];

    data.appointments = [appointment("visit", 1)];
    availability = Array.from(
      { length: 4 },
      (_, i) => new Date(`2026-06-17T${14 + i}:00:00Z`),
    );

    const customized = {
      ...services,
      bookingService: {
        ...services.bookingService,
        getAvailability: async (
          _duration: number,
          _member: string,
          range: { from: Date; to: Date },
        ) =>
          availability.filter(
            (start) => +start >= +range.from && +start <= +range.to,
          ),
      },
    } as unknown as IServicesContainer;

    const ctx = { ...context(), services: customized };
    const detector = createCoreDetectors(ctx).find(
      (item) => item.id === "upcoming-capacity",
    )!;

    const findings = await detector.detect(ctx);
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.facts.date?.value, "2026-06-17");
    assert.equal(findings[0]?.facts.openings?.value, 4);
    assert.equal(findings[0]?.facts.openings?.isVisible, false);
    assert.equal(findings[0]?.facts.availableTimes?.format, "time-list");
    assert.deepEqual(
      JSON.parse(String(findings[0]?.facts.availableTimes?.value)),
      availability.map((start) => start.toISOString()),
    );

    const revision = candidateRevision(findings[0]!);
    availability = availability.map((start) => new Date(+start + 15 * 60_000));
    assert.notEqual(
      candidateRevision((await detector.detect(ctx))[0]!),
      revision,
    );

    availability = availability.slice(0, 3);
    assert.equal((await detector.detect(ctx)).length, 0);
  });

  it("detects a material same-service staff capacity difference", async () => {
    data.services = [
      row({
        _id: "service",
        name: "Treatment",
        durationType: "fixed",
        duration: 60,
        staff: [{ memberId: "low" }, { memberId: "high" }],
      }),
    ];

    const customized = {
      ...services,
      teamService: {
        ...services.teamService,
        getActiveMembers: async () => [
          { _id: "low", name: "Low" },
          { _id: "high", name: "High" },
        ],
      },
      bookingService: {
        ...services.bookingService,
        getAvailability: async (_duration: number, member: string) =>
          Array.from(
            { length: member === "high" ? 6 : 2 },
            (_, i) => new Date(+now + i * 3600000),
          ),
      },
    } as unknown as IServicesContainer;

    const ctx = { ...context(), services: customized };
    const detector = createCoreDetectors(ctx).find(
      (item) => item.id === "staff-capacity",
    )!;

    const findings = await detector.detect(ctx);
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.facts.higherOpenings?.value, 6);
    assert.equal(findings[0]?.facts.lowerOpenings?.value, 2);
  });

  it("detects three recent cancellations for a customer and clears when below threshold", async () => {
    data.customers = [row({ _id: "customer", name: "Sam" })];
    data.appointments = [
      appointment("a", 1, "customer", "canceled"),
      appointment("b", 30, "customer", "canceled"),
      appointment("c", 90, "customer", "canceled"),
      appointment("old", 91, "customer", "canceled"),
    ];

    const findings = await detect("repeat-cancellations");
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.facts.count?.value, 3);
    data.appointments.pop();
    data.appointments.pop();
    assert.equal((await detect("repeat-cancellations")).length, 0);
  });

  it("counts non-overlapping tomorrow windows and ignores closed days", async () => {
    data.services = [
      row({
        _id: "service",
        name: "Popular treatment",
        durationType: "fixed",
        duration: 60,
        staff: [{ memberId: "member" }],
      }),
    ];

    data.appointments = [appointment("recent-service", 1)];
    availability = [
      new Date("2026-06-16T14:00Z"),
      new Date("2026-06-16T14:30Z"),
      new Date("2026-06-16T15:00Z"),
    ];

    const tomorrow = (await detect("tomorrow"))[0];
    assert.equal(tomorrow?.facts.openings?.value, 2);
    assert.deepEqual(
      JSON.parse(String(tomorrow?.facts.availableTimes?.value)),
      ["2026-06-16T14:00:00.000Z", "2026-06-16T15:00:00.000Z"],
    );

    availability = [];
    assert.equal((await detect("tomorrow")).length, 0);
  });

  it("uses the member's service duration override when looking for openings", async () => {
    data.services = [
      row({
        _id: "service",
        name: "Popular treatment",
        durationType: "fixed",
        duration: 60,
        staff: [{ memberId: "member", durationOverride: 90 }],
      }),
    ];

    data.appointments = [appointment("recent-service", 1)];
    await detect("tomorrow");
    assert.equal(requestedDuration, 90);
  });

  it("uses each member's most popular recent completed service instead of the shortest", async () => {
    data.services = [
      row({
        _id: "short",
        name: "Quick treatment",
        durationType: "fixed",
        duration: 30,
        staff: [{ memberId: "member" }],
      }),
      row({
        _id: "popular",
        name: "Signature treatment",
        durationType: "fixed",
        duration: 90,
        staff: [{ memberId: "member" }],
      }),
    ];

    data.appointments = [
      { ...appointment("popular-1", 1), service: { _id: "popular" } },
      { ...appointment("popular-2", 2), service: { _id: "popular" } },
      { ...appointment("short-1", 1), service: { _id: "short" } },
      ...Array.from({ length: 5 }, (_, i) => ({
        ...appointment("canceled-" + i, 1, "customer", "canceled"),
        service: { _id: "short" },
      })),
      ...Array.from({ length: 5 }, (_, i) => ({
        ...appointment("no-show-" + i, 1, "customer", "noShow"),
        service: { _id: "short" },
      })),
      ...Array.from({ length: 5 }, (_, i) => ({
        ...appointment("old-" + i, 100),
        service: { _id: "short" },
      })),
      ...Array.from({ length: 5 }, (_, i) => ({
        ...appointment("other-member-" + i, 1),
        memberId: "other",
        service: { _id: "short" },
      })),
      { ...appointment("future", -1), service: { _id: "short" } },
      { ...appointment("ongoing", 0), service: { _id: "short" } },
    ];

    availability = [
      new Date("2026-06-16T14:00Z"),
      new Date("2026-06-16T14:30Z"),
      new Date("2026-06-16T15:00Z"),
    ];

    const [result] = await detect("tomorrow");
    assert.equal(requestedDuration, 90);
    assert.equal(result?.facts.service?.value, "Signature treatment");
    assert.equal(
      result?.facts.service?.label,
      "admin.avoInsights.facts.service",
    );

    assert.equal(result?.facts.serviceId?.value, "popular");
    assert.equal(result?.facts.serviceId?.isVisible, false);
    assert.equal(result?.facts.openings?.value, 1);
    assert.equal(result?.facts.duration?.value, 90);
  });

  it("does not guess a popular service when there is no eligible history", async () => {
    data.services = [
      row({
        _id: "service",
        name: "Treatment",
        durationType: "fixed",
        duration: 60,
        staff: [{ memberId: "member" }],
      }),
    ];

    availability = [new Date("2026-06-16T14:00Z")];
    assert.deepEqual(await detect("tomorrow"), []);
    assert.equal(requestedDuration, 0);
    data.appointments = [
      appointment("old", 100),
      { ...appointment("removed", 1), service: { _id: "removed-service" } },
    ];

    assert.deepEqual(await detect("tomorrow"), []);
    assert.equal(requestedDuration, 0);
  });

  it("breaks popularity ties by the most recent completed appointment", async () => {
    data.services = [
      row({
        _id: "older",
        name: "Older favourite",
        durationType: "fixed",
        duration: 30,
        staff: [{ memberId: "member" }],
      }),
      row({
        _id: "recent",
        name: "Recent favourite",
        durationType: "fixed",
        duration: 60,
        staff: [{ memberId: "member" }],
      }),
    ];

    data.appointments = [
      { ...appointment("older", 5), service: { _id: "older" } },
      { ...appointment("recent", 1), service: { _id: "recent" } },
    ];

    availability = [new Date("2026-06-16T14:00Z")];
    assert.equal(
      (await detect("tomorrow"))[0]?.facts.service?.value,
      "Recent favourite",
    );

    data.services.reverse();
    assert.equal(
      (await detect("tomorrow"))[0]?.facts.service?.value,
      "Recent favourite",
    );
  });

  it("uses the popular flexible service's typical duration without counting addons", async () => {
    data.services = [
      row({
        _id: "service",
        name: "Flexible treatment",
        durationType: "flexible",
        durationMin: 30,
        durationMax: 120,
        durationStep: 30,
        staff: [{ memberId: "member" }],
      }),
    ];

    data.appointments = [
      {
        ...appointment("long-1", 1),
        service: { _id: "service", duration: 90 },
        totalDuration: 150,
      },
      {
        ...appointment("long-2", 2),
        service: { _id: "service", duration: 90 },
        totalDuration: 150,
      },
      {
        ...appointment("short", 3),
        service: { _id: "service", duration: 30 },
        totalDuration: 30,
      },
    ];

    availability = [new Date("2026-06-16T14:00Z")];
    const [result] = await detect("tomorrow");
    assert.equal(requestedDuration, 90);
    assert.equal(result?.facts.duration?.value, 90);
    assert.equal(result?.facts.service?.value, "Flexible treatment");
  });

  it("requires repeat history for retention and suppresses customers with a future booking", async () => {
    data.customers = [row({ _id: "customer", name: "Sam" })];
    data.appointments = [
      appointment("a", 120),
      appointment("b", 90),
      appointment("c", 60),
    ];

    const retention = await detect("retention");
    assert.equal(retention.length, 1);
    assert.equal(
      retention[0]?.materials.email?.preferredAction,
      "send-to-target",
    );

    assert.deepEqual(retention[0]?.target, {
      type: "customer",
      customerId: "customer",
    });

    data.appointments.push(appointment("future", -2));
    assert.equal((await detect("retention")).length, 0);
  });

  it("counts collected tips toward the outstanding balance and rounds fractional cents", () => {
    const payment = (amount: number, tipAmount = 0) => ({
      amount,
      tipAmount,
      type: "payment" as const,
      status: "paid" as const,
    });

    assert.equal(
      getAppointmentPaymentInformation({
        totalPrice: 90,
        payments: [payment(108, 18)],
      } as any).amountLeft,
      0,
    );

    assert.equal(
      getAppointmentPaymentInformation({
        totalPrice: 90,
        payments: [payment(58, 18)],
      } as any).amountLeft,
      32,
    );

    assert.equal(
      getAppointmentPaymentInformation({
        totalPrice: 90,
        payments: [payment(85), { ...payment(30), type: "tips" }],
      } as any).amountLeft,
      0,
    );

    assert.equal(
      getAppointmentPaymentInformation({
        totalPrice: 90,
        payments: [{ ...payment(115, 30), refunds: [{ amount: 30 }] }],
      } as any).amountLeft,
      5,
    );

    assert.equal(
      getAppointmentPaymentInformation({
        totalPrice: 0.3,
        payments: [payment(0.1), payment(0.2)],
      } as any).amountLeft,
      0,
    );
  });

  it("finds unpaid appointments and excludes package coverage", async () => {
    data.appointments = [appointment("a", 2)];
    data.appointments[0]!.service.name = "Massage";
    const facts = (await detect("unpaid"))[0]!.facts;
    assert.equal(facts.balance?.value, 90);
    assert.equal(facts.balance?.format, "currency");
    assert.equal(facts.appointmentId?.isVisible, false);
    assert.equal(facts.customer?.value, "Sam");
    assert.equal(facts.service?.value, "Massage");
    assert.equal(
      facts.date?.value,
      data.appointments[0]!.dateTime.toISOString(),
    );

    data.appointments[0]!.packageUsage = { customerPackageId: "package" };
    assert.equal((await detect("unpaid")).length, 0);
  });

  it("does not flag an appointment when a payment and tip cover its price", async () => {
    data.appointments = [appointment("paid-with-tip", 2)];
    data.payments = [
      row({
        appointmentId: "paid-with-tip",
        amount: 85,
        status: "paid",
        type: "payment",
      }),
      row({
        appointmentId: "paid-with-tip",
        amount: 30,
        status: "paid",
        type: "tips",
      }),
    ];

    assert.equal((await detect("unpaid")).length, 0);
  });

  it("enforces minimum samples for no-shows", async () => {
    data.appointments = Array.from({ length: 10 }, (_, i) =>
      appointment(String(i), i + 1, "customer", i < 3 ? "noShow" : "confirmed"),
    );

    assert.equal((await detect("no-show")).length, 1);
    data.appointments.pop();
    assert.equal((await detect("no-show")).length, 0);
  });

  it("counts only recorded customer late cancellations", async () => {
    data.appointments = Array.from({ length: 10 }, (_, i) =>
      appointment(
        String(i),
        i + 1,
        "customer",
        i < 3 ? "canceled" : "confirmed",
      ),
    );

    data["appointments-history"] = data.appointments.slice(0, 3).map((a) =>
      row({
        appointmentId: a._id,
        type: "statusChanged",
        dateTime: new Date(+a.dateTime - 3600_000),
        data: { by: "customer", newStatus: "canceled" },
      }),
    );

    assert.equal((await detect("late-cancellation")).length, 1);
    data["appointments-history"][0]!.data.by = "member";
    assert.equal((await detect("late-cancellation")).length, 0);
  });

  it("offers first-visit follow-up only in its window", async () => {
    data.customers = [row({ _id: "customer", name: "Sam" })];
    data.appointments = [appointment("a", 2)];
    const candidates = await detect("first-visit");
    assert.equal(candidates.length, 1);
    assert.equal(
      candidates[0]!.materials?.email?.preferredAction,
      "send-to-target",
    );

    data.appointments.push(appointment("older", 400));
    assert.equal((await detect("first-visit")).length, 0);
  });

  it("uses recorded birthdays without inferring missing dates", async () => {
    data.customers = [
      row({
        _id: "customer",
        name: "Sam",
        dateOfBirth: new Date("1990-06-20T00:00Z"),
      }),
      row({ _id: "unknown", name: "Unknown" }),
    ];

    assert.equal((await detect("birthday")).length, 1);
  });

  it("finds a recent tenth visit and excludes no-shows", async () => {
    data.customers = [row({ _id: "customer", name: "Sam" })];
    data.appointments = Array.from({ length: 10 }, (_, i) =>
      appointment(String(i), i * 20 + 2),
    );

    const milestones = await detect("milestone");
    assert.equal(milestones.length, 1);
    assert.deepEqual(milestones[0]?.target, {
      type: "customer",
      customerId: "customer",
    });

    assert.equal(
      milestones[0]?.materials.email?.preferredAction,
      "send-to-target",
    );

    data.appointments[0]!.status = "noShow";
    assert.equal((await detect("milestone")).length, 0);
  });

  it("detects package renewal and expiry with a shared group", async () => {
    data.customers = [row({ _id: "customer", name: "Sam" })];
    data["customer-packages"] = [
      row({
        _id: "p",
        packageId: "catalog",
        customerId: "customer",
        name: "Package",
        status: "active",
        remainingCredits: 1,
        totalCredits: 10,
        purchasedAt: new Date("2026-05-01"),
        expiresAt: new Date("2026-06-22"),
      }),
    ];

    const renewal = await detect("package-renewal"),
      expiry = await detect("package-expiry");

    assert.equal(renewal.length, 1);
    assert.equal(expiry.length, 1);
    assert.equal(renewal[0]?.groupKey, expiry[0]?.groupKey);
    assert.equal(renewal[0]?.facts.customer?.value, "Sam");
    assert.equal(expiry[0]?.facts.expiresAt?.value, "2026-06-22T00:00:00.000Z");
    data["customer-packages"].push({
      ...data["customer-packages"][0],
      _id: "replacement",
      remainingCredits: 10,
      purchasedAt: now,
    });

    assert.equal((await detect("package-renewal")).length, 0);
  });

  it("identifies aging gift cards by code, customer, value and dates", async () => {
    data["gift-cards"] = [
      row({
        _id: "g",
        customerId: "customer",
        status: "active",
        createdAt: new Date("2026-01-01"),
        amountLeft: 20,
        code: "GIFT-123",
        customer: { name: "Sam" },
        amount: 100,
        expiresAt: new Date("2026-12-31"),
      }),
    ];

    const result = await detect("gift-balance");
    assert.equal(result.length, 1);
    assert.deepEqual(result[0]?.target, {
      type: "customer",
      customerId: "customer",
      giftCardId: "g",
    });

    assert.equal(result[0]?.materials.email?.preferredAction, "send-to-target");
    assert.equal(result[0]?.facts.code?.value, "GIFT-123");
    assert.equal(result[0]?.facts.customer?.value, "Sam");
    assert.equal(result[0]?.facts.amount?.value, 100);
    assert.equal(result[0]?.facts.balance?.value, 20);
    assert.equal(result[0]?.facts.balance?.format, "currency");
    assert.equal(result[0]?.facts.expiresAt?.format, "date");
    assert.equal(result[0]?.facts.code?.label, "admin.avoInsights.facts.code");
    assert.equal(result[0]?.facts.issuedAt?.value, "2026-01-01T00:00:00.000Z");
    assert.equal(result[0]?.facts.expiresAt?.value, "2026-12-31T00:00:00.000Z");
    data["gift-cards"][0]!.expiresAt = new Date(+now + 3600000);
    assert.equal(+(await detect("gift-balance"))[0]!.expiresAt, +now + 3600000);
    data["gift-cards"][0]!.expiresAt = now;
    assert.equal((await detect("gift-balance")).length, 0);
    delete data["gift-cards"][0]!.code;
    delete data["gift-cards"][0]!.expiresAt;
    assert.equal((await detect("gift-balance"))[0]?.facts.code?.value, "");
  });

  it("compares revenue against a positive sufficient baseline", async () => {
    aggregates = [{ netPayments: 50 }, { netPayments: 400 }];
    data.payments = Array.from({ length: 20 }, () =>
      row({ status: "paid", paidAt: new Date("2026-05-20") }),
    );

    const result = await detect("revenue");
    assert.equal(result.length, 1);
    assert.ok(result[0]?.actions.some((action) => action.id === "prepare"));
    aggregates = [{ netPayments: 90 }, { netPayments: 400 }];
    assert.equal((await detect("revenue")).length, 0);
  });

  it("does not flag a revenue drop when scheduled staff time fell substantially", async () => {
    aggregates = [{ netPayments: 50 }, { netPayments: 400 }];
    data.payments = Array.from({ length: 20 }, () =>
      row({ status: "paid", paidAt: new Date("2026-05-20") }),
    );

    revenueSchedule = Object.fromEntries(
      ["2026-05-11", "2026-05-18", "2026-05-25", "2026-06-01"].map((date) => [
        date,
        [{ start: "09:00", end: "17:00" }],
      ]),
    );

    try {
      assert.equal((await detect("revenue")).length, 0);
    } finally {
      revenueSchedule = {};
    }
  });

  it("does not compare revenue across a member departure or arrival", async () => {
    aggregates = [{ netPayments: 50 }, { netPayments: 400 }];
    data.payments = Array.from({ length: 20 }, () =>
      row({ status: "paid", paidAt: new Date("2026-05-20") }),
    );

    revenueMembers.push({
      _id: "departed",
      status: "inactive",
      createdAt: new Date("2020-01-01"),
      inactivatedAt: new Date("2026-06-08"),
    });

    assert.equal((await detect("revenue")).length, 0);

    revenueMembers[1] = {
      _id: "new-member",
      status: "active",
      createdAt: new Date("2026-06-08"),
    };

    assert.equal((await detect("revenue")).length, 0);

    revenueMembers[1] = {
      _id: "old-departure",
      status: "inactive",
      createdAt: new Date("2020-01-01"),
      inactivatedAt: new Date("2025-01-01"),
    };

    assert.equal((await detect("revenue")).length, 1);
  });

  it("requires enough sessions for a conversion finding", async () => {
    data["booking-progress-analytics-daily"] = [
      row({
        date: new Date("2026-06-14T04:00Z"),
        metrics: { started: 50, completed: 10 },
      }),
      row({
        date: new Date("2026-05-20T04:00Z"),
        metrics: { started: 200, completed: 100 },
      }),
    ];

    assert.equal((await detect("conversion")).length, 1);
    data["booking-progress-analytics-daily"][0]!.metrics.started = 49;
    assert.equal((await detect("conversion")).length, 0);
  });

  it("suggests a package from repeat service demand", async () => {
    data.services = [row({ _id: "service", name: "Massage" })];
    data.appointments = Array.from({ length: 9 }, (_, i) =>
      appointment(String(i), i + 2, `customer-${i % 3}`),
    );

    assert.equal((await detect("package-opportunity")).length, 1);
    data["appointment-packages"] = [
      row({ status: "active", items: [{ serviceId: "service" }] }),
    ];

    assert.equal((await detect("package-opportunity")).length, 0);
  });

  it("extends seasonal actions with installed app capabilities", async () => {
    const basic = await detect("seasonal");
    assert.ok(basic.length);
    assert.ok(!basic[0]!.actions[0]!.assets!.includes("app:first:brochure"));
    apps = [
      row({
        _id: "first",
        name: "custom-content",
        status: "connected",
        scopes: ["avo-insight-material-provider"],
        provider: {
          getInsightMaterialAssets: () => [
            {
              asset: "app:first:brochure",
              label: "app.custom.brochure",
              permissions: [],
            },
          ],
        },
      }),
      row({
        _id: "second",
        name: "custom-media",
        status: "connected",
        scopes: ["avo-insight-material-provider"],
        provider: {
          getInsightMaterialAssets: () => [
            {
              asset: "app:second:poster",
              label: "app.custom.poster",
              permissions: [],
            },
          ],
        },
      }),
    ];

    const expanded = await detect("seasonal");
    assert.ok(expanded[0]!.actions[0]!.assets!.includes("app:first:brochure"));
    assert.ok(expanded[0]!.actions[0]!.assets!.includes("app:second:poster"));
  });
});

describe("access and insight lifecycle", () => {
  const candidate: InsightCandidate = {
    detectorId: "test",
    notifications: {
      dashboard: {
        title: { key: "admin.avoInsights.newInsight" },
        message: { key: "admin.avoInsights.title" },
      },
      push: {
        title: { key: "admin.avoInsights.newInsight" },
        message: { key: "admin.avoInsights.title" },
      },
    },
    occurrenceKey: "episode",
    target: { type: "company" },
    materials: { email: { preferredAction: "create-template" } },
    category: "customers",
    priority: "normal",
    facts: { count: { value: 1 } },
    entityRefs: [],
    memberIds: [],
    appIds: [],
    permissions: [],
    actions: [],
    expiresAt: new Date(+now + 86_400_000),
  };

  const insight = (): AvoInsight => ({
    ...candidate,
    _id: "insight",
    organizationId,
    status: "active",
    revision: candidateRevision(candidate),
    createdAt: now,
    updatedAt: now,
    evaluatedAt: now,
  });

  const user = {
    organizationId,
    memberId: "member",
    memberStatus: "active",
    role: "owner",
    subscriptionStatus: "active",
    subscriptionPlanTier: "studio",
  } as SessionUser;

  it("labels company email materials as templates and customer messages as email", async () => {
    const service = new AvoInsightsService(organizationId, services);
    const access = { user, accessibleAppIds: new Set<string>() };
    const company = insight();
    const customer = {
      ...company,
      target: { type: "customer" as const, customerId: "customer" },
      materials: { email: { preferredAction: "send-to-target" as const } },
    };

    assert.equal(
      (await service.materialDefinitions(access, company)).find(
        (m) => m.asset === "email",
      )?.label,
      "admin.avoInsights.assets.emailTemplate",
    );

    assert.equal(
      (await service.materialDefinitions(access, customer)).find(
        (m) => m.asset === "email",
      )?.label,
      "admin.avoInsights.assets.email",
    );
  });

  it("offers discount materials for revenue and retention only with discount access", async () => {
    const service = new AvoInsightsService(organizationId, services);
    const access = { user, accessibleAppIds: new Set<string>() };
    for (const detectorId of ["revenue", "retention"]) {
      const record = { ...insight(), detectorId };
      assert.ok(
        (await service.allowedAssets(record, access)).includes("discount"),
      );

      assert.ok(
        !(
          await service.allowedAssets(record, {
            ...access,
            user: { ...user, subscriptionPlanTier: "free" },
          })
        ).includes("discount"),
      );
    }

    assert.ok(
      !(await service.allowedAssets(insight(), access)).includes("discount"),
    );
  });

  it("invalidates existing paused capacity insights during evaluation", async () => {
    const records = ["tomorrow", "upcoming-capacity"].map((detectorId) => ({
      ...insight(),
      _id: detectorId,
      detectorId,
    }));

    data[insightCollections.insights] = records;

    await new AvoInsightsService(organizationId, services).evaluate({
      now,
      detectorId: "not-registered",
      trigger: "revalidation",
    });

    assert.deepEqual(
      records.map((record) => record.status),
      ["invalidated", "invalidated"],
    );
  });

  it("keeps stored materials reviewable after an insight resolves while blocking new actions", async () => {
    const record = { ...insight(), status: "resolved" as const };
    data[insightCollections.insights] = [record];
    data[insightCollections.preparations] = [
      row({
        _id: "draft",
        insightId: record._id,
        revision: record.revision,
        asset: "social",
        status: "ready",
        result: { data: { text: "Saved caption" } },
      }),
    ];

    const service = new AvoInsightsService(organizationId, services);
    const access = { user, accessibleAppIds: new Set<string>() };
    service.allowedAssets = async () => ["social"];
    await assert.rejects(
      service.get(record._id, access),
      /no longer actionable/,
    );

    assert.equal(
      (await service.get(record._id, access, false, true)).status,
      "resolved",
    );

    assert.equal(
      (await service.preparations(record._id, access)).items[0]?.result?.data
        ?.text,
      "Saved caption",
    );
  });

  it("pages material history while checking ready drafts across all pages", async () => {
    const record = insight();
    data[insightCollections.insights] = [record];
    data[insightCollections.preparations] = Array.from(
      { length: 30 },
      (_, index) =>
        row({
          _id: `draft-${index}`,
          insightId: record._id,
          revision: record.revision,
          asset: "social",
          status: index === 0 ? "ready" : "failed",
          ownerBrief: "$special brief",
          createdAt: new Date(2020, 0, index + 1),
          updatedAt: new Date(),
        }),
    );

    const service = new AvoInsightsService(organizationId, services);
    const access = { user, accessibleAppIds: new Set<string>() };
    service.allowedAssets = async () => ["social"];
    const first = await service.preparations(record._id, access);
    const second = await service.preparations(record._id, access, 25);
    assert.equal(first.items.length, 25);
    assert.equal(first.hasMore, true);
    assert.equal(second.items.length, 5);
    assert.equal(second.hasMore, false);
    assert.deepEqual(
      (await service.preparationSummary(record, access, "$special brief"))
        .readyAssets,
      ["social"],
    );

    assert.deepEqual(
      (await service.preparationSummary(record, access, "another brief"))
        .readyAssets,
      [],
    );
  });

  it("hides existing insights when team seats or core features are unavailable", () => {
    const access = {
      user: {
        ...user,
        availableUsers: 1,
        subscriptionPlanTier: "solo" as const,
      },
      accessibleAppIds: new Set<string>(),
    };

    const teamInsight = { ...insight(), detectorId: "staff-capacity" };
    assert.equal(canReadInsight(teamInsight, access), false);
    assert.equal(
      canReadInsight(teamInsight, {
        ...access,
        user: { ...access.user, availableUsers: 5 },
      }),
      true,
    );

    assert.equal(
      canReadInsight(teamInsight, {
        ...access,
        user: { ...access.user, feesExempt: true },
      }),
      true,
    );

    assert.equal(
      canReadInsight(
        { ...insight(), detectorId: "revenue", feature: undefined },
        { ...access, user: { ...access.user, subscriptionPlanTier: "free" } },
      ),
      false,
    );
  });

  it("isolates organizations and gates permissions, apps and billing", () => {
    const access = { user, accessibleAppIds: new Set<string>() };
    assert.equal(canReadInsight(insight(), access), true);
    assert.equal(
      canReadInsight({ ...insight(), organizationId: "other" }, access),
      false,
    );

    assert.equal(
      canReadInsight({ ...insight(), appIds: ["private"] }, access),
      false,
    );

    assert.equal(
      canReadInsight(
        { ...insight(), feature: "payments" },
        { ...access, user: { ...user, subscriptionPlanTier: "free" } },
      ),
      false,
    );

    assert.equal(
      canReadInsight(
        {
          ...insight(),
          permissions: [{ resource: "billing", action: "read" }],
        },
        { ...access, user: { ...user, role: "staff" } },
      ),
      false,
    );

    assert.equal(
      canReadInsight(insight(), {
        ...access,
        user: { ...user, memberStatus: "inactive" },
      }),
      false,
    );
  });

  it("limits insights to owners and admins, including insights without resource permissions", () => {
    for (const role of ["owner", "admin", "coordinator", "staff"] as const) {
      assert.equal(
        canReadInsight(
          { ...insight(), permissions: [] },
          {
            user: { ...user, role },
            accessibleAppIds: new Set<string>(),
          },
        ),
        role === "owner" || role === "admin",
      );
    }
  });

  it("selects email behavior from the target and preferred action and includes both in the revision", () => {
    assert.equal(getInsightEmailAction(candidate), "template");
    const recipient: InsightCandidate = {
      ...candidate,
      detectorId: "any-detector",
      target: { type: "customer", customerId: "customer" },
      materials: { email: { preferredAction: "send-to-target" } },
    };

    assert.equal(getInsightEmailAction(recipient), "customer-message");
    assert.equal(
      getInsightEmailAction({ ...recipient, detectorId: "another-detector" }),
      "customer-message",
    );

    assert.equal(
      getInsightEmailAction({
        ...recipient,
        materials: { email: { preferredAction: "create-template" } },
      }),
      "template",
    );

    assert.equal(
      getInsightEmailAction({ ...recipient, target: { type: "company" } }),
      "template",
    );

    assert.equal(
      getInsightEmailAction({
        ...recipient,
        target: { type: "member", memberId: "member" },
      }),
      "template",
    );

    assert.notEqual(
      candidateRevision(recipient),
      candidateRevision({
        ...recipient,
        target: { type: "customer", customerId: "other" },
      }),
    );

    assert.notEqual(
      candidateRevision(recipient),
      candidateRevision({
        ...recipient,
        materials: { email: { preferredAction: "create-template" } },
      }),
    );
  });

  it("delegates material action validation to the insight detector and fails closed", async () => {
    const service = new AvoInsightsService(organizationId, services);
    service.detectors = async () => [
      {
        id: "app:example:custom",
        cadence: "daily",
        events: [],
        detect: async () => [],
        validateAction: async (value, action, context) =>
          value.target.type === "customer" &&
          action.asset === "email" &&
          action.kind === "send-to-target" &&
          context.organizationId === organizationId,
      },
    ];

    const appInsight: InsightCandidate = {
      ...candidate,
      detectorId: "app:example:custom",
      target: { type: "customer", customerId: "customer" },
      materials: {
        email: { preferredAction: "send-to-target" },
        "app:example:brochure": { preferredAction: "save-draft" },
      },
    };

    assert.equal(
      appInsight.materials["app:example:brochure"]?.preferredAction,
      "save-draft",
    );

    assert.equal(
      await service.validateMaterialAction(
        appInsight,
        "email",
        "send-to-target",
      ),
      true,
    );

    assert.equal(
      await service.validateMaterialAction(
        appInsight,
        "page",
        "send-to-target",
      ),
      false,
    );

    assert.equal(
      await service.validateMaterialAction(
        { ...appInsight, detectorId: "unknown" },
        "email",
        "send-to-target",
      ),
      false,
    );

    service.detectors = async () => [
      {
        id: appInsight.detectorId,
        cadence: "daily",
        events: [],
        detect: async () => [],
      },
    ];

    assert.equal(
      await service.validateMaterialAction(
        appInsight,
        "email",
        "send-to-target",
      ),
      false,
    );
  });

  it("opens editable customer drafts without sending or creating a template", async () => {
    const content = { id: "root", type: "EmailLayout", data: { children: [] } };
    const preparation = row({
      _id: "email-draft",
      revision: "revision",
      asset: "email",
      status: "ready",
      result: {
        data: { content, settings: { subject: "Hello {{customer.name}}" } },
      },
    });

    const scoped = {
      ...services,
      bookingService: {
        getAppointment: async () => ({
          _id: "appointment",
          customerId: "customer",
          customer: { name: "Alex", email: "alex@example.com" },
        }),
      },
    } as unknown as IServicesContainer;

    const recipient = {
      ...candidate,
      detectorId: "unpaid",
      target: {
        type: "appointment" as const,
        appointmentId: "appointment",
        customerId: "customer",
      },
      materials: { email: { preferredAction: "send-to-target" as const } },
      facts: {
        appointmentId: { value: "appointment" },
        customerId: { value: "customer" },
      },
    };

    const draft = await buildInsightEmailDraft(
      scoped,
      recipient,
      preparation as any,
    );

    assert.deepEqual(draft, {
      preparationId: "email-draft",
      revision: "revision",
      target: { appointmentId: "appointment" },
      message: {
        channel: "email",
        subject: "Hello {{customer.name}}",
        content,
      },
    });

    await assert.rejects(
      buildInsightEmailDraft(
        scoped,
        {
          ...recipient,
          materials: { email: { preferredAction: "create-template" } },
        },
        preparation as any,
      ),
      /reusable template/,
    );

    await assert.rejects(
      buildInsightEmailDraft(
        {
          ...scoped,
          bookingService: {
            getAppointment: async () => ({
              _id: "appointment",
              customerId: "customer",
              customer: { email: "" },
            }),
          },
        } as unknown as IServicesContainer,
        recipient,
        preparation as any,
      ),
      /email address/,
    );
  });

  it("preserves manual resolution across evaluation and revalidates reopening", async () => {
    const current = {
      ...candidate,
      expiresAt: new Date(Date.now() + 86400000),
    };

    const record = {
      ...insight(),
      ...current,
      _id: insightId(organizationId, current.detectorId, current.occurrenceKey),
      revision: candidateRevision(current),
      evaluatedAt: new Date(),
    };

    data[insightCollections.insights] = [record];
    const service = new AvoInsightsService(organizationId, services);
    service.detectors = async () =>
      [{ id: current.detectorId, detect: async () => [current] }] as any;

    const access = { user, accessibleAppIds: new Set<string>() };
    await service.setResolved(record._id, access, record.revision, true);
    assert.equal(record.status, "resolved");
    assert.equal((record as any).manualResolution.memberId, user.memberId);
    await service.evaluate({ force: true });
    assert.equal(record.status, "resolved");
    await service.setResolved(record._id, access, record.revision, false);
    assert.equal(record.status, "active");
    assert.equal((record as any).manualResolution, undefined);
    await assert.rejects(
      service.setResolved(record._id, access, "stale", true),
      /Insight changed/,
    );
  });

  it("keeps revisions stable across freshness updates", () => {
    assert.equal(
      candidateRevision(candidate),
      candidateRevision({
        ...candidate,
        expiresAt: new Date(+candidate.expiresAt + 1000),
      }),
    );

    assert.notEqual(
      candidateRevision(candidate),
      candidateRevision({ ...candidate, facts: { count: { value: 2 } } }),
    );

    assert.notEqual(insightId("one", "a", "b"), insightId("two", "a", "b"));
  });

  it("excludes ongoing and canceled appointments from visit estimates", () => {
    assert.equal(
      visitHistory(
        [
          appointment("past", 1),
          appointment("now", 0),
          appointment("cancel", 1, "c", "canceled"),
        ] as never,
        now,
      ).length,
      1,
    );
  });

  it("emits new-insight events once per automatic occurrence, including after repeated refreshes", async () => {
    const emitted: Row[] = [];
    const service = new AvoInsightsService(organizationId, {
      ...services,
      eventService: {
        emit: async (type: string, payload: Row) => {
          emitted.push({ type, payload });
        },
      },
    } as unknown as IServicesContainer);

    let current = candidate;
    service.detectors = async () => [
      {
        id: "test",
        cadence: "interval",
        events: [],
        detect: async () => [current],
      },
    ];

    await service.evaluate({ now, force: true });
    await service.evaluate({ now, force: true });
    current = { ...candidate, facts: { count: { value: 2 } } };
    await service.evaluate({ now, force: true });
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0]!.type, "avoInsight.detected");
    assert.equal(
      data[insightCollections.insights]![0]!.notificationStatus,
      "sent",
    );

    current = { ...candidate, occurrenceKey: "another-occurrence" };
    await service.evaluate({ now, force: true });
    assert.equal(emitted.length, 2);
  });

  for (const trigger of ["manual", "revalidation"] as const) {
    it(`does not notify for ${trigger} discovery or notify later about that already discovered insight`, async () => {
      let events = 0;
      let refreshes = 0;
      const service = new AvoInsightsService(organizationId, {
        ...services,
        eventService: {
          emit: async () => {
            events++;
          },
        },
        dashboardNotificationsService: {
          publishNotification: async () => {
            refreshes++;
          },
        },
      } as unknown as IServicesContainer);

      service.detectors = async () => [
        {
          id: "test",
          cadence: "interval",
          events: [],
          detect: async () => [candidate],
        },
      ];

      await service.evaluate({ now, force: true, trigger });
      assert.equal(
        data[insightCollections.insights]![0]!.notificationStatus,
        "suppressed",
      );

      await service.evaluate({ now, force: true });
      assert.equal(events, 0);
      assert.equal(refreshes, 2);
    });
  }

  it("retries pending event delivery on automatic evaluation, keeping manual refresh silent", async () => {
    let fail = true;
    let attempts = 0;
    const service = new AvoInsightsService(organizationId, {
      ...services,
      eventService: {
        emit: async () => {
          attempts++;
          if (fail) throw new Error("Queue unavailable");
        },
      },
    } as unknown as IServicesContainer);

    service.detectors = async () => [
      {
        id: "test",
        cadence: "interval",
        events: [],
        detect: async () => [candidate],
      },
    ];

    await service.evaluate({ now });
    assert.equal(
      data[insightCollections.insights]![0]!.notificationStatus,
      "pending",
    );

    fail = false;
    await service.evaluate({ now, trigger: "manual" });
    assert.equal(attempts, 1);
    await service.evaluate({ now });
    assert.equal(attempts, 2);
    assert.equal(
      data[insightCollections.insights]![0]!.notificationStatus,
      "sent",
    );
  });

  it("uses each insight's channel content and rechecks recipients, app access, and billing before delivery", async () => {
    const active = { ...insight(), expiresAt: new Date(Date.now() + 86400000) };
    data[insightCollections.insights] = [active];
    const members = [
      { _id: "owner", role: "owner", status: "active" },
      { _id: "admin", role: "admin", status: "active" },
      { _id: "staff", role: "staff", status: "active" },
      { _id: "inactive-owner", role: "owner", status: "inactive" },
    ];

    const scoped = {
      ...services,
      teamService: {
        ...services.teamService,
        getActiveMembers: async () => members,
      },
    } as unknown as IServicesContainer;

    const definition = AVO_INSIGHT_EVENT_DEFINITIONS["avoInsight.detected"]!;
    if (
      typeof definition.dashboardNotification !== "function" ||
      typeof definition.pushNotification !== "function"
    ) {
      throw new Error("Missing channels");
    }

    const envelope = {
      id: "new-event",
      type: "avoInsight.detected",
      organizationId,
      createdAt: new Date(),
      source: { actor: "system" as const },
      payload: { insightId: active._id, detectorId: active.detectorId },
    };

    const dashboard = await definition.dashboardNotification(
      envelope,
      scoped,
      async () => db as never,
    );

    const push = await definition.pushNotification(
      envelope,
      scoped,
      async () => db as never,
    );

    assert.deepEqual(
      dashboard?.toast?.title,
      candidate.notifications.dashboard.title,
    );

    assert.deepEqual(push?.body, candidate.notifications.push.message);
    assert.deepEqual(push?.audience?.memberIds, ["owner", "admin"]);
    assert.equal(dashboard?.toast?.action?.href, push?.url);
    assert.equal(definition.emailNotifications, false);
    active.appIds = ["private"];
    apps = [
      row({
        _id: "private",
        name: "private-tool",
        metadata: { target: "member" },
        memberId: "owner",
        status: "connected",
      }),
    ];

    assert.deepEqual(
      (
        await definition.pushNotification(
          envelope,
          scoped,
          async () => db as never,
        )
      )?.audience?.memberIds,
      ["owner"],
    );

    active.appIds = [];
    active.feature = "financials";
    const downgraded = {
      ...scoped,
      organizationService: {
        getOrganization: async () => ({
          polarSubscriptionStatus: "active",
          feesExempt: false,
        }),
      },
    } as unknown as IServicesContainer;

    assert.equal(
      await definition.pushNotification(
        envelope,
        downgraded,
        async () => db as never,
      ),
      null,
    );

    data[insightCollections.settings] = [row({ enabled: false })];
    assert.equal(
      await definition.pushNotification(
        envelope,
        scoped,
        async () => db as never,
      ),
      null,
    );

    data[insightCollections.settings] = [];
    active.status = "resolved";
    assert.equal(
      await definition.pushNotification(
        envelope,
        scoped,
        async () => db as never,
      ),
      null,
    );
  });

  it("expires overdue insights instead of resolving their disappeared conditions", async () => {
    const service = new AvoInsightsService(organizationId, services);
    service.detectors = async () => [
      { id: "test", cadence: "interval", events: [], detect: async () => [] },
    ];

    const overdue = insight();
    data[insightCollections.insights] = [overdue];
    await service.evaluate({ now: overdue.expiresAt, force: true });
    assert.equal(overdue.status, "expired");
  });

  it("deduplicates evaluations, preserves old findings on failure, and resolves disappeared conditions", async () => {
    const service = new AvoInsightsService(organizationId, services);
    service.settings = async () => ({
      ...defaultInsightSettings,
      enabled: true,
    });

    let present = true,
      fail = false;

    service.detectors = async () => [
      {
        id: "test",
        cadence: "interval",
        events: [],
        detect: async () => {
          if (fail) throw new Error("Source unavailable");

          return present ? [candidate] : [];
        },
      } as AvoInsightDetector,
    ];

    await service.evaluate({ now });
    await service.evaluate({ now });
    assert.equal(data[insightCollections.insights]?.length, 1);
    fail = true;
    await service.evaluate({ now: new Date(+now + 1000) });
    assert.equal(data[insightCollections.insights]?.[0]?.status, "active");
    fail = false;
    present = false;
    await service.evaluate({ now: new Date(+now + 2000) });
    assert.equal(data[insightCollections.insights]?.[0]?.status, "resolved");
  });

  it("runs a local-date daily period only once, including after DST", async () => {
    const service = new AvoInsightsService(organizationId, services);
    service.settings = async () => ({
      ...defaultInsightSettings,
      enabled: true,
    });

    let runs = 0;
    service.detectors = async () => [
      {
        id: "test",
        cadence: "daily",
        events: [],
        detect: async () => {
          runs++;
          return [];
        },
      },
    ];

    const local = DateTime.fromISO("2026-11-01T08:00", {
      zone: "America/Toronto",
    });

    await service.evaluate({ now: local.minus({ hours: 1 }).toJSDate() });
    assert.equal(runs, 0);
    await service.evaluate({ now: local.toJSDate() });
    await service.evaluate({ now: local.plus({ hours: 1 }).toJSDate() });
    assert.equal(runs, 1);
  });

  for (const cadence of ["daily", "weekly"] as const) {
    for (const trigger of ["event", "manual", "revalidation"] as const) {
      it(`keeps an early ${trigger} evaluation separate from the scheduled ${cadence} scan`, async () => {
        const service = new AvoInsightsService(organizationId, services);
        let runs = 0;
        service.detectors = async () => [
          {
            id: "checkpoint-test",
            cadence,
            events: ["customer.*"],
            detect: async () => {
              runs++;
              return [];
            },
          },
        ];

        const morning = DateTime.fromISO("2026-11-02T08:00", {
          zone: "America/Toronto",
        });

        const early = morning.minus({ hours: 1 }).toJSDate();
        await service.evaluate({
          now: early,
          ...(trigger === "event"
            ? { event: "customer.updated" }
            : trigger === "manual"
              ? { force: true, trigger: "manual" as const }
              : {
                  detectorId: "checkpoint-test",
                  trigger: "revalidation" as const,
                }),
        });

        assert.equal(runs, 1);
        assert.equal(data[insightCollections.evaluations]?.length ?? 0, 0);

        await service.evaluate({ now: morning.toJSDate() });
        await service.evaluate({ now: morning.plus({ hours: 1 }).toJSDate() });
        assert.equal(runs, 2);

        await service.evaluate({ now: morning.plus({ days: 1 }).toJSDate() });
        assert.equal(runs, cadence === "daily" ? 3 : 2);
        await service.evaluate({ now: morning.plus({ weeks: 1 }).toJSDate() });
        assert.equal(runs, cadence === "daily" ? 4 : 3);
      });
    }
  }

  it("snoozes until local 8am tomorrow or seven days later across daylight saving", async () => {
    const previousNow = Settings.now;
    Settings.now = () => Date.parse("2026-03-07T17:00:00Z");
    try {
      data[insightCollections.insights] = [insight()];
      const service = new AvoInsightsService(organizationId, services);
      const access = { user, accessibleAppIds: new Set<string>() };
      await service.preference("insight", access, "snooze");
      assert.equal(
        data[insightCollections.preferences]![0]!.snoozedUntil.toISOString(),
        "2026-03-08T12:00:00.000Z",
      );

      await service.preference("insight", access, "snooze", "three-days");
      assert.equal(
        data[insightCollections.preferences]![0]!.snoozedUntil.toISOString(),
        "2026-03-10T12:00:00.000Z",
      );

      await service.preference("insight", access, "snooze", "next-week");
      assert.equal(
        data[insightCollections.preferences]![0]!.snoozedUntil.toISOString(),
        "2026-03-14T12:00:00.000Z",
      );
    } finally {
      Settings.now = previousNow;
    }
  });

  it("keeps read, dismissal, and snooze state separate between members", async () => {
    const current = new Date();
    data[insightCollections.insights] = [
      {
        ...insight(),
        expiresAt: new Date(+current + 2 * 86_400_000),
        evaluatedAt: current,
      },
    ];

    const service = new AvoInsightsService(organizationId, services);
    service.settings = async () => ({
      ...defaultInsightSettings,
      enabled: true,
    });

    const first = { user, accessibleAppIds: new Set<string>() },
      second = {
        user: { ...user, memberId: "other-member" },
        accessibleAppIds: new Set<string>(),
      };

    await service.preference("insight", first, "read");
    await service.preference("insight", second, "snooze");
    await service.preference("insight", first, "dismiss");
    const preferences = data[insightCollections.preferences]!;
    assert.equal(
      preferences.find((p) => p.memberId === "member")?.dismissed,
      true,
    );

    assert.equal(
      preferences.find((p) => p.memberId === "other-member")?.dismissed,
      undefined,
    );

    await service.preference("insight", first, "restore");
    assert.equal(
      preferences.find((p) => p.memberId === "member")?.dismissed,
      false,
    );

    assert.ok(
      preferences.find((p) => p.memberId === "other-member")?.snoozedUntil,
    );
  });

  it("executes concurrent duplicate approvals once", async () => {
    const collection = db.collection(
      insightCollections.executions,
    ) as unknown as Collection<InsightExecution>;

    const record: InsightExecution = {
      _id: "approved-action",
      organizationId,
      insightId: "insight",
      revision: "v1",
      memberId: "member",
      status: "executing",
      createdAt: now,
      updatedAt: now,
    };

    let sent = 0;
    await Promise.all(
      Array.from({ length: 10 }, () =>
        runInsightExecution(collection, { ...record }, async () => {
          sent++;
        }),
      ),
    );

    assert.equal(sent, 1);
    assert.equal(data[insightCollections.executions]?.length, 1);
    assert.equal(data[insightCollections.executions]?.[0]?.status, "queued");
  });

  it("does not automatically repeat an uncertain delivery", async () => {
    const collection = db.collection(
      insightCollections.executions,
    ) as unknown as Collection<InsightExecution>;

    const record: InsightExecution = {
      _id: "uncertain",
      organizationId,
      insightId: "insight",
      revision: "v1",
      memberId: "member",
      status: "executing",
      createdAt: now,
      updatedAt: now,
    };

    let sent = 0;
    await assert.rejects(
      runInsightExecution(collection, { ...record }, async () => {
        sent++;
        throw new Error("Acknowledgement lost");
      }),
    );

    const repeated = await runInsightExecution(
      collection,
      { ...record },
      async () => {
        sent++;
      },
    );

    assert.equal(sent, 1);
    assert.equal(repeated.status, "unknown");
  });

  it("invalidates an app-dependent insight when its app is removed", async () => {
    data[insightCollections.insights] = [
      { ...insight(), appIds: ["removed-app"] },
    ];

    const service = new AvoInsightsService(organizationId, services);
    service.settings = async () => ({
      ...defaultInsightSettings,
      enabled: true,
    });

    service.detectors = async () => [
      { id: "test", cadence: "interval", events: [], detect: async () => [] },
    ];

    await service.evaluate({ now });
    assert.equal(data[insightCollections.insights]?.[0]?.status, "invalidated");
  });

  function pendingReminder() {
    data.appointments = [appointment("unpaid", 2)];
    data[insightCollections.insights] = [
      {
        ...insight(),
        detectorId: "unpaid",
        target: {
          type: "appointment",
          appointmentId: "unpaid",
          customerId: "customer",
        },
        materials: { email: { preferredAction: "send-to-target" } },
        facts: {
          balance: { value: 90 },
          appointmentId: { value: "unpaid" },
          customerId: { value: "customer" },
        },
        revision: "approved",
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    ];

    data[insightCollections.executions] = [
      row({
        _id: "delivery",
        insightId: "insight",
        preparationId: "email-material",
        revision: "approved",
        memberId: "member",
        status: "queued",
        bindings: [],
      }),
    ];

    data[insightCollections.settings] = [
      row({ _id: organizationId, ...defaultInsightSettings, enabled: true }),
    ];

    data[insightCollections.preparations] = [
      row({
        _id: "email-material",
        insightId: "insight",
        revision: "approved",
        asset: "email",
        status: "ready",
      }),
    ];

    return {
      idempotencyKey: "delivery",
      retryPolicy: "no-automatic-retry",
      email: { to: "sam@example.com", subject: "Balance", body: "Reminder" },
      appointmentId: "unpaid",
      customerId: "customer",
      participantType: "customer",
      handledBy: "apps.communications.handledBy.appointment",
    } as EmailNotificationRequest;
  }

  it("claims a delivery once even if the queue repeats a stalled job", async () => {
    const email = pendingReminder();
    assert.equal(
      (await claimInsightEmailDispatch(organizationId, services, email))
        .shouldSend,
      true,
    );

    assert.equal(
      (await claimInsightEmailDispatch(organizationId, services, email))
        .alreadyClaimed,
      true,
    );
  });

  it("passes a saved app destination into an editable block and blocks delivery when it expires", async () => {
    const email = pendingReminder();
    let available = true;
    apps = [
      row({
        _id: "destination-app",
        name: "custom-destination",
        status: "connected",
        scopes: ["avo-insight-material-provider"],
        provider: {
          getInsightMaterialAssets: () => [
            {
              asset: "app:destination-app:link",
              bindingArgumentRoots: ["paymentLink"],
              bindingGuardRoot: "paymentLink",
              bindingLinkRoot: "paymentLink",
              label: "test",
              permissions: [],
            },
          ],
          resolveInsightMaterialBinding: async () =>
            available
              ? {
                  arguments: {
                    paymentLink: "https://example.com/customer-link",
                  },
                }
              : null,
        },
      }),
    ];

    const record = data[insightCollections.insights]![0] as AvoInsight;
    const preparation = row({
      _id: "app-material",
      insightId: "insight",
      revision: "approved",
      asset: "app:destination-app:link",
      status: "ready",
      result: { id: "saved", data: { appId: "destination-app" } },
    });

    record.actions = [
      { id: "prepare", kind: "prepare", assets: ["app:destination-app:link"] },
    ];

    data[insightCollections.preparations]!.push(preparation);
    data[insightCollections.executions]![0]!.bindings = [
      materialBindingFromArguments(
        "app:destination-app",
        "app:destination-app:link",
        "saved",
        { paymentLink: "https://example.com/customer-link" },
        ["paymentLink"],
        undefined,
        { guard: "paymentLink", link: "paymentLink" },
      ).binding,
    ];

    available = false;
    assert.equal(
      (await claimInsightEmailDispatch(organizationId, services, email))
        .shouldSend,
      false,
    );

    assert.equal(
      data[insightCollections.executions]![0]!.dispatchClaimedAt,
      undefined,
    );
  });

  it("blocks delivery if the destination URL differs from the approved URL", async () => {
    const email = pendingReminder();
    apps = [
      row({
        _id: "destination-app",
        name: "custom-destination",
        status: "connected",
        scopes: ["avo-insight-material-provider"],
        provider: {
          getInsightMaterialAssets: () => [
            {
              asset: "app:destination-app:link",
              bindingArgumentRoots: ["paymentLink"],
              bindingGuardRoot: "paymentLink",
              bindingLinkRoot: "paymentLink",
              label: "test",
              permissions: [],
            },
          ],
          resolveInsightMaterialBinding: async () => ({
            arguments: {
              paymentLink: "https://studio.worker-domain/payment?id=valid",
            },
          }),
        },
      }),
    ];

    data[insightCollections.insights]![0]!.actions = [
      { id: "prepare", kind: "prepare", assets: ["app:destination-app:link"] },
    ];

    data[insightCollections.preparations]!.push(
      row({
        _id: "app-material",
        insightId: "insight",
        revision: "approved",
        asset: "app:destination-app:link",
        status: "ready",
        result: { id: "saved", data: { appId: "destination-app" } },
      }),
    );

    data[insightCollections.executions]![0]!.bindings = [
      materialBindingFromArguments(
        "app:destination-app",
        "app:destination-app:link",
        "saved",
        { paymentLink: "https://studio.example.com/payment?id=valid" },
        ["paymentLink"],
        undefined,
        { guard: "paymentLink", link: "paymentLink" },
      ).binding,
    ];

    const decision = await claimInsightEmailDispatch(
      organizationId,
      services,
      email,
    );

    assert.equal(decision.shouldSend, false);
    assert.equal(
      decision.reason,
      "The linked material changed before delivery",
    );

    assert.equal(
      data[insightCollections.executions]![0]!.dispatchClaimedAt,
      undefined,
    );
  });

  it("detects app variables and distinguishes conditional from required links", () => {
    assert.equal(
      usesInsightTemplateVariable("Pay: {{paymentLink}}", "paymentLink"),
      true,
    );

    assert.equal(
      usesInsightTemplateVariable("{{otherPaymentLinkUrl}}", "paymentLink"),
      false,
    );

    assert.equal(
      requiresInsightTemplateVariable("Pay: {{paymentLink}}", "paymentLink"),
      true,
    );

    assert.equal(
      requiresInsightTemplateVariable(
        "{{#paymentLink}}Pay {{paymentLink}}{{/paymentLink}}",
        "paymentLink",
      ),
      false,
    );

    assert.equal(
      requiresInsightTemplateVariable(
        "{{^paymentLink}}Contact us to pay{{/paymentLink}}",
        "paymentLink",
      ),
      false,
    );

    const optional = {
      type: "ConditionalContainer",
      data: {
        props: {
          condition: "paymentLink",
          then: {
            children: [
              {
                type: "Button",
                data: { props: { url: "{{paymentLink}}" } },
              },
            ],
          },
          otherwise: { children: [] },
        },
      },
    };

    assert.equal(usesInsightTemplateVariable(optional, "paymentLink"), true);
    assert.equal(
      requiresInsightTemplateVariable(optional, "paymentLink"),
      false,
    );
  });

  it("keeps app template variables in reusable emails and rejects literal customer names", async () => {
    const record = {
      ...insight(),
      target: { type: "customer", customerId: "c" },
      facts: { customer: { value: "Sam" } },
    } as AvoInsight;

    const content = {
      id: "root",
      type: "EmailLayout",
      data: {
        children: [
          {
            id: "slot",
            type: "ConditionalContainer",
            data: {
              props: {
                condition: "paymentLink",
                then: {
                  children: [
                    {
                      id: "button",
                      type: "Button",
                      data: {
                        props: {
                          text: "Pay securely",
                          url: "{{paymentLink}}",
                        },
                      },
                    },
                  ],
                },
                otherwise: { children: [] },
              },
            },
          },
        ],
      },
    };

    const draft = row({
      result: {
        data: { settings: { subject: "Hello {{customer.name}}" }, content },
      },
    });

    const saved = reusableInsightEmailContent(record, draft as any, "en");
    assert.deepEqual(saved, content);
    const { renderToStaticMarkup } = await import(
      "@hacado/email-builder/static"
    );

    const rendered = await renderToStaticMarkup({
      document: saved as any,
      args: {},
    });

    assert.ok(!rendered.includes("Pay securely"));
    assert.ok(!rendered.includes("{{paymentLink}}"));
    for (const name of [
      "Dmytro Bondarchuk",
      "O'Neil-Smith",
      "Dmytro [B.] (Jr.)",
      "\u041e\u043b\u0435\u043d\u0430 \u041a\u043e\u0432\u0430\u043b\u0435\u043d\u043a\u043e",
      "????? ??????",
      "Pat (Jr.)",
    ]) {
      record.facts.customer = { value: name };
      draft.result.data.settings.subject = "Hello {{customer.name}}";
      assert.doesNotThrow(() =>
        reusableInsightEmailContent(record, draft as any, "en"),
      );

      draft.result.data.settings.subject = `Hello ${name}`;
      assert.throws(
        () => reusableInsightEmailContent(record, draft as any, "en"),
        /customer-specific/,
      );
    }

    record.facts.customer = { value: "Dmytro Bondarchuk" };
    draft.result.data.settings.subject =
      "{{customer.name}}, meet Dmytro Bondarchukson";

    assert.doesNotThrow(() =>
      reusableInsightEmailContent(record, draft as any, "en"),
    );
  });

  it("keeps an approved delivery valid when the owner marks the insight resolved", async () => {
    const email = pendingReminder();
    const record = data[insightCollections.insights]![0]!;
    record.status = "resolved";
    record.manualResolution = {
      memberId: "member",
      revision: "approved",
      resolvedAt: new Date(),
    };

    assert.equal(
      (await claimInsightEmailDispatch(organizationId, services, email))
        .shouldSend,
      true,
    );
  });

  for (const change of [
    "target",
    "preferred action",
    "preparation",
    "settings",
    "revision",
  ] as const) {
    it(`blocks delivery after its ${change} changes`, async () => {
      const email = pendingReminder();
      if (change === "target") {
        data[insightCollections.insights]![0]!.target.appointmentId = "other";
      }

      if (change === "preferred action") {
        data[insightCollections.insights]![0]!.materials.email.preferredAction =
          "create-template";
      }

      if (change === "preparation") data[insightCollections.preparations] = [];
      if (change === "settings") {
        data[insightCollections.settings]![0]!.enabled = false;
      }

      if (change === "revision") {
        data[insightCollections.insights]![0]!.revision = "changed";
      }

      assert.equal(
        (await claimInsightEmailDispatch(organizationId, services, email))
          .shouldSend,
        false,
      );

      assert.equal(
        data[insightCollections.executions]![0]!.dispatchClaimedAt,
        undefined,
      );
    });
  }

  function emailApproval() {
    pendingReminder();
    data[insightCollections.executions] = [];
    const sent: EmailNotificationRequest[] = [];
    const scoped = {
      ...services,
      configurationService: {
        getConfigurations: async () => ({
          booking: {},
          general,
          brand: { language: "en" },
          social: {},
          styling: {},
        }),
      },
      organizationService: {
        getOrganization: async () => ({ slug: "studio", feesExempt: true }),
      },
      pagesService: {
        findManageAppointmentUrl: async () => "https://studio.example/manage",
        findBookingUrl: async () => "https://studio.example/book",
      },
      notificationService: {
        sendEmail: async (email: EmailNotificationRequest) => {
          sent.push(email);
        },
      },
    } as unknown as IServicesContainer;

    const service = new AvoInsightsService(organizationId, scoped);
    scoped.avoInsightsService = service;
    service.get = async () =>
      data[insightCollections.insights]![0] as AvoInsight;

    service.allowedAssets = async () => ["email"];
    const access = { user, accessibleAppIds: new Set<string>() };
    const input = {
      preparationId: "email-material",
      revision: "approved",
      message: {
        channel: "email" as const,
        subject: "Edited reminder for {{customer.name}}",
        content: { id: "root", type: "EmailLayout", data: { children: [] } },
      },
    };

    return { service, access, input, sent };
  }

  it("uses an existing email template without generating and preserves approval checks", async () => {
    const ctx = emailApproval();
    const content = { id: "root", type: "EmailLayout", data: { children: [] } };
    ctx.service.services.templatesService = {
      getTemplate: async (id: string) =>
        id === "template"
          ? {
              _id: id,
              type: "email",
              subject: "Hello {{customer.name}}",
              value: content,
            }
          : null,
    } as any;

    await assert.rejects(
      ctx.service.prepareEmailFromTemplate(
        "insight",
        "approved",
        "template",
        ctx.access,
        [{ provider: "core:unknown", asset: "anything", resourceId: "id" }],
      ),
      /unknown material provider/i,
    );

    const preparation = await ctx.service.prepareEmailFromTemplate(
      "insight",
      "approved",
      "template",
      ctx.access,
    );

    assert.equal(preparation.source?.templateId, "template");
    assert.deepEqual(preparation.result?.data?.content, content);
    const draft = await ctx.service.emailDraft(preparation._id, ctx.access);
    assert.equal(draft.message.subject, "Hello {{customer.name}}");
    await queueInsightEmail(ctx.service, ctx.access, {
      ...ctx.input,
      preparationId: preparation._id,
      message: draft.message,
    });

    assert.equal(ctx.sent[0]?.email.subject, "Hello Sam");
    await assert.rejects(
      ctx.service.prepareEmailFromTemplate(
        "insight",
        "old",
        "template",
        ctx.access,
      ),
      /changed/,
    );

    await assert.rejects(
      ctx.service.prepareEmailFromTemplate(
        "insight",
        "approved",
        "missing",
        ctx.access,
      ),
      /not found/,
    );
  });

  it("uses an app-declared variable in a selected template without changing its button", async () => {
    const ctx = emailApproval();
    let available = true;
    let destinationUrl = "https://example.com/current-payment";
    let destinationAmount = 20;
    const asset = "app:destination-app:link" as const;
    apps = [
      row({
        _id: "destination-app",
        name: "custom-destination",
        status: "connected",
        scopes: ["avo-insight-material-provider"],
        provider: {
          getInsightMaterialAssets: () => [
            {
              asset,
              bindingArgumentRoots: ["paymentLink", "payment"],
              bindingGuardRoot: "paymentLink",
              bindingLinkRoot: "paymentLink",
              label: "test",
              permissions: [],
            },
          ],
          resolveInsightMaterialBinding: async () =>
            available
              ? {
                  arguments: {
                    paymentLink: destinationUrl,
                    payment: { amount: destinationAmount },
                  },
                }
              : null,
        },
      }),
    ];

    ctx.service.allowedAssets = async () => ["email", asset];
    ctx.access.accessibleAppIds.add("destination-app");
    const original = {
      id: "root",
      type: "EmailLayout",
      data: {
        children: [
          { id: "intro", type: "Text", data: { props: { value: [] } } },
          {
            id: "slot",
            type: "ConditionalContainer",
            data: {
              props: {
                condition: "paymentLink",
                then: {
                  children: [
                    {
                      id: "button",
                      type: "Button",
                      data: {
                        props: {
                          text: "Pay securely",
                          url: "{{paymentLink}}",
                        },
                        style: { textAlign: "center" },
                      },
                    },
                  ],
                },
                otherwise: { children: [] },
              },
            },
          },
          { id: "footer", type: "Text", data: { props: { value: [] } } },
        ],
      },
    };

    ctx.service.services.templatesService = {
      getTemplate: async () => ({
        _id: "template",
        type: "email",
        subject: "Balance {{payment.amountFormatted}}",
        value: original,
      }),
    } as any;

    const preparation = await ctx.service.prepareEmailFromTemplate(
      "insight",
      "approved",
      "template",
      ctx.access,
    );

    const before = await ctx.service.emailDraft(preparation._id, ctx.access);
    assert.equal(before.templateArguments?.paymentLink, undefined);
    data[insightCollections.preparations]!.push(
      row({
        _id: "link",
        insightId: "insight",
        revision: "approved",
        asset,
        status: "ready",
        result: { id: "payment", data: { appId: "destination-app" } },
        createdAt: new Date(),
      }),
    );

    const revalidations: boolean[] = [];
    ctx.service.get = async (_id, _access, revalidate = false) => {
      revalidations.push(revalidate);
      return data[insightCollections.insights]![0] as AvoInsight;
    };

    const preview = await ctx.service.emailDraft(
      preparation._id,
      ctx.access,
      false,
    );

    assert.ok(
      revalidations.length > 0 && revalidations.every((value) => !value),
    );

    assert.equal(
      preview.templateArguments?.paymentLink,
      "https://example.com/current-payment",
    );

    assert.deepEqual(preview.message.content, original);
    revalidations.length = 0;
    const draft = await ctx.service.emailDraft(preparation._id, ctx.access);
    assert.ok(revalidations.includes(true));
    destinationUrl = "https://example.com/changed-payment";
    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, {
        ...ctx.input,
        preparationId: preparation._id,
        message: draft.message,
        reviewedBindings: draft.bindings,
      }),
      /changed; reopen/,
    );

    destinationUrl = "https://example.com/current-payment";
    destinationAmount = 30;
    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, {
        ...ctx.input,
        preparationId: preparation._id,
        message: draft.message,
        reviewedBindings: draft.bindings,
      }),
      /changed; reopen/,
    );

    destinationAmount = 20;
    const execution = await queueInsightEmail(ctx.service, ctx.access, {
      ...ctx.input,
      preparationId: preparation._id,
      message: draft.message,
      reviewedBindings: draft.bindings,
    });

    assert.equal(execution.bindings?.[0]?.resourceId, "payment");
    assert.match(
      ctx.sent[0]!.email.body,
      /https:\/\/example.com\/current-payment/,
    );

    assert.match(ctx.sent[0]!.email.subject, /20/);
    assert.ok(!ctx.sent[0]!.email.subject.includes("{{"));
    assert.ok(!ctx.sent[0]!.email.body.includes("{{paymentLink}}"));
    destinationAmount = 30;
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );

    destinationAmount = 20;
    available = false;
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );
  });

  it("renders the published management link in an approved customer email", async () => {
    const ctx = emailApproval();
    ctx.input.message.subject = "Manage: {{manageLink}}";
    ctx.input.message.content.data.children = [
      {
        id: "text",
        type: "Text",
        data: {
          style: {},
          props: {
            value: [
              {
                type: "paragraph",
                content: [
                  { text: "Manage appointment", url: "{{manageLink}}" },
                ],
              },
            ],
          },
        },
      },
    ] as never[];

    await queueInsightEmail(ctx.service, ctx.access, ctx.input);

    assert.equal(
      ctx.sent[0]?.email.subject,
      "Manage: https://studio.example/manage",
    );

    assert.match(
      ctx.sent[0]!.email.body,
      /href="https:\/\/studio\.example\/manage"/,
    );
  });

  it("does not invent a management link when no public page is available", async () => {
    const ctx = emailApproval();
    ctx.service.services.pagesService.findManageAppointmentUrl = async () =>
      undefined;

    ctx.input.message.subject =
      "{{#manageLink}}Manage: {{manageLink}}{{/manageLink}}{{^manageLink}}Contact us{{/manageLink}}";

    await queueInsightEmail(ctx.service, ctx.access, ctx.input);

    assert.equal(ctx.sent[0]?.email.subject, "Contact us");
  });

  it("queues edited reminders through a durable approval and deduplicates concurrent submissions", async () => {
    const ctx = emailApproval();
    const executions = await Promise.all([
      queueInsightEmail(ctx.service, ctx.access, ctx.input),
      queueInsightEmail(ctx.service, ctx.access, ctx.input),
    ]);

    assert.equal(executions[0]!._id, executions[1]!._id);
    assert.equal(ctx.sent.length, 1);
    const email = ctx.sent[0]!;
    assert.equal(email.email.subject, "Edited reminder for Sam");
    assert.equal(email.email.to, "sam@example.com");
    assert.equal(email.appointmentId, "unpaid");
    assert.equal(email.idempotencyKey, executions[0]!._id);
    assert.equal(email.retryPolicy, "no-automatic-retry");
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          email,
        )
      ).shouldSend,
      true,
    );
  });

  it("resolves another app's declared variable without payment-specific logic", async () => {
    const ctx = emailApproval();
    const asset = "app:brochure:document" as const;
    const secondAsset = "app:booking:link" as const;
    apps = [
      row({
        _id: "brochure",
        name: "custom-destination",
        status: "connected",
        scopes: ["avo-insight-material-provider"],
        provider: {
          getInsightMaterialAssets: () => [
            {
              asset,
              bindingArgumentRoots: ["brochureUrl"],
              bindingGuardRoot: "brochureUrl",
              bindingLinkRoot: "brochureUrl",
              label: "test",
              permissions: [],
            },
          ],
          resolveInsightMaterialBinding: async () => ({
            arguments: {
              brochureUrl: "https://example.com/brochure",
            },
          }),
        },
      }),
      row({
        _id: "booking",
        name: "custom-destination",
        status: "connected",
        scopes: ["avo-insight-material-provider"],
        provider: {
          getInsightMaterialAssets: () => [
            {
              asset: secondAsset,
              bindingArgumentRoots: ["offerLink"],
              bindingGuardRoot: "offerLink",
              bindingLinkRoot: "offerLink",
              label: "test",
              permissions: [],
            },
          ],
          resolveInsightMaterialBinding: async () => ({
            arguments: {
              offerLink: "https://example.com/book",
            },
          }),
        },
      }),
    ];

    ctx.service.allowedAssets = async () => ["email", asset, secondAsset];
    ctx.access.accessibleAppIds.add("brochure");
    ctx.access.accessibleAppIds.add("booking");
    data[insightCollections.preparations]!.push(
      row({
        _id: "brochure-material",
        insightId: "insight",
        revision: "approved",
        asset,
        status: "ready",
        result: { id: "doc", data: { appId: "brochure" } },
      }),
    );

    data[insightCollections.preparations]!.push(
      row({
        _id: "booking-material",
        insightId: "insight",
        revision: "approved",
        asset: secondAsset,
        status: "ready",
        result: { id: "booking-link", data: { appId: "booking" } },
      }),
    );

    ctx.input.message.subject = "View {{brochureUrl}} and {{offerLink}}";
    data[insightCollections.preparations]![0]!.result = {
      data: {
        content: ctx.input.message.content,
        settings: { subject: ctx.input.message.subject },
      },
    };

    const draft = await ctx.service.emailDraft(
      ctx.input.preparationId,
      ctx.access,
    );

    const execution = await queueInsightEmail(ctx.service, ctx.access, {
      ...ctx.input,
      reviewedBindings: draft.bindings,
    });

    assert.equal(
      ctx.sent[0]!.email.subject,
      "View https://example.com/brochure and https://example.com/book",
    );

    assert.deepEqual(
      new Set(execution.bindings?.map((item) => item.resourceId)),
      new Set(["doc", "booking-link"]),
    );
  });

  it("allows a guarded discount without a selection and rejects an unguarded one", async () => {
    const ctx = emailApproval();
    ctx.service.allowedAssets = async () => ["email", "discount"];
    ctx.input.message.subject = "{{discountOffer.code}}";

    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, ctx.input),
      /Select a linked material/,
    );

    ctx.input.message.subject =
      "{{#discountOffer}}Offer: {{discountOffer.code}}{{/discountOffer}}Hello";

    const preparation = data[insightCollections.preparations]![0]!;
    preparation.result = {
      data: {
        content: ctx.input.message.content,
        settings: { subject: ctx.input.message.subject },
      },
    };

    await ctx.service.emailDraft(preparation._id, ctx.access);
    await queueInsightEmail(ctx.service, ctx.access, ctx.input);
    assert.equal(ctx.sent[0]!.email.subject, "Hello");
  });

  it("requires an unguarded destination and allows an optional conditional without it", async () => {
    const ctx = emailApproval();
    const asset = "app:destination-app:link" as const;
    apps = [
      row({
        _id: "destination-app",
        name: "custom-destination",
        status: "connected",
        scopes: ["avo-insight-material-provider"],
        provider: {
          getInsightMaterialAssets: () => [
            {
              asset,
              bindingArgumentRoots: ["paymentLink", "payment"],
              bindingGuardRoot: "paymentLink",
              bindingLinkRoot: "paymentLink",
              label: "test",
              permissions: [],
            },
          ],
          resolveInsightMaterialBinding: async () => null,
        },
      }),
    ];

    ctx.service.allowedAssets = async () => ["email", asset];
    ctx.access.accessibleAppIds.add("destination-app");
    ctx.input.message.subject = "Pay {{paymentLink}}";
    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, ctx.input),
      /Create the linked material/,
    );

    ctx.input.message.subject = "Due {{payment.amountFormatted}}";
    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, ctx.input),
      /Create the linked material/,
    );

    ctx.input.message.subject = "Reminder";
    ctx.input.message.content = {
      id: "root",
      type: "EmailLayout",
      data: {
        children: [
          {
            id: "slot",
            type: "ConditionalContainer",
            data: {
              props: {
                condition: "paymentLink",
                then: {
                  children: [
                    {
                      id: "button",
                      type: "Button",
                      data: {
                        props: {
                          text: "Pay securely {{payment.amountFormatted}}",
                          url: "{{paymentLink}}",
                        },
                      },
                    },
                  ],
                },
                otherwise: { children: [] },
              },
            },
          },
        ],
      },
    } as any;

    await queueInsightEmail(ctx.service, ctx.access, ctx.input);
    assert.ok(!ctx.sent[0]!.email.body.includes("Pay securely"));
  });

  it("rejects unguarded payment fields when the app is unavailable", async () => {
    const ctx = emailApproval();
    ctx.service.allowedAssets = async () => ["email"];
    ctx.service.materialDefinitions = async () => [];
    ctx.input.message.subject = "Pay {{paymentLink}}";

    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, ctx.input),
      /required template resource is unavailable/i,
    );

    ctx.input.message.subject =
      "{{#paymentLink}}Pay {{paymentLink}}{{/paymentLink}}Reminder";

    await queueInsightEmail(ctx.service, ctx.access, ctx.input);
    assert.equal(ctx.sent[0]!.email.subject, "Reminder");
  });

  it("renders gift card placeholders for a direct email and rechecks card changes before delivery", async () => {
    const ctx = emailApproval();
    const card = {
      _id: "gift",
      customerId: "customer",
      status: "active",
      code: "CARD-123",
      amount: 100,
      amountLeft: 25,
      createdAt: new Date(Date.now() - 90 * 86400000),
      expiresAt: new Date(Date.now() + 30 * 86400000),
    };

    const insight = data[insightCollections.insights]![0]!;
    insight.detectorId = "gift-balance";
    insight.target = {
      type: "customer",
      customerId: "customer",
      giftCardId: "gift",
    };

    insight.facts = {
      code: { value: card.code },
      balance: { value: card.amountLeft },
      amount: { value: card.amount },
      issuedAt: { value: card.createdAt.toISOString() },
      expiresAt: { value: card.expiresAt.toISOString() },
    };

    ctx.service.services.customersService = {
      getCustomer: async () => ({
        _id: "customer",
        name: "Sam",
        email: "sam@example.com",
      }),
    } as any;

    ctx.service.services.giftCardsService = {
      getGiftCard: async () => card,
      getGiftCards: async () => ({ items: [], total: 0 }),
    } as any;

    ctx.input.message.subject =
      "{{customer.name}}: {{giftCard.code}} â€” {{giftCard.amountLeftFormatted}}";

    await queueInsightEmail(ctx.service, ctx.access, ctx.input);
    assert.match(ctx.sent[0]!.email.subject, /Sam: CARD-123/);
    assert.match(ctx.sent[0]!.email.subject, /25/);
    assert.ok(!ctx.sent[0]!.email.subject.includes("{{"));
    card.amountLeft = 10;
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );

    card.amountLeft = 25;
    for (const change of [
      { code: "OTHER" },
      { status: "inactive" },
      { customerId: "another-customer" },
      { expiresAt: new Date(Date.now() - 1000) },
    ]) {
      const previous = { ...card };
      Object.assign(card, change);
      assert.equal(
        (
          await claimInsightEmailDispatch(
            organizationId,
            ctx.service.services,
            ctx.sent[0]!,
          )
        ).shouldSend,
        false,
      );

      Object.assign(card, previous);
    }

    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      true,
    );
  });

  it("queues a return message for the customer and rechecks new bookings before delivery", async () => {
    const ctx = emailApproval();
    ctx.input.message.subject =
      "Welcome back, {{customer.name}}: 15% off with RETURN15";

    data.appointments = [];
    data[insightCollections.insights]![0]!.detectorId = "retention";
    data[insightCollections.insights]![0]!.target = {
      type: "customer",
      customerId: "customer",
    };

    data[insightCollections.insights]![0]!.facts = {
      customerId: { value: "customer" },
      lastVisit: { value: new Date(Date.now() - 60 * 86400000).toISOString() },
    };

    ctx.service.services.customersService = {
      getCustomer: async () => ({
        _id: "customer",
        name: "Sam",
        email: "sam@example.com",
      }),
    } as any;

    const draft = await buildInsightEmailDraft(
      ctx.service.services,
      data[insightCollections.insights]![0] as InsightCandidate,
      {
        ...data[insightCollections.preparations]![0],
        result: { data: { content: ctx.input.message.content } },
      } as any,
    );

    assert.deepEqual(draft.target, { customerId: "customer" });
    const execution = await queueInsightEmail(
      ctx.service,
      ctx.access,
      ctx.input,
    );

    assert.equal(ctx.sent[0]!.email.to, "sam@example.com");
    assert.equal(
      ctx.sent[0]!.email.subject,
      "Welcome back, Sam: 15% off with RETURN15",
    );

    assert.equal(ctx.sent[0]!.customerId, "customer");
    assert.equal(ctx.sent[0]!.appointmentId, undefined);
    assert.equal(ctx.sent[0]!.idempotencyKey, execution._id);

    data.appointments.push({
      ...appointment("new-booking", -2),
      dateTime: new Date(Date.now() + 2 * 86400000),
    });

    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );

    data.appointments = [];
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      true,
    );
  });

  it("saves a discount as an independent material and restores its selection", async () => {
    const ctx = emailApproval();
    const insight = data[insightCollections.insights]![0]!;
    insight.detectorId = "retention";
    insight.target = { type: "customer", customerId: "customer" };
    ctx.service.allowedAssets = async () => ["discount", "email"];
    ctx.service.materialDefinitions = async () => [
      {
        asset: "discount",
        label: "admin.avoInsights.discountMaterial",
        permissions: [],
        feature: "discounts",
      },
    ];

    ctx.service.services.catalogService = {
      getDiscount: async () => ({
        _id: "offer",
        name: "Welcome back",
        enabled: true,
        type: "percentage",
        value: 10,
        codes: ["RETURN10"],
        updatedAt: new Date("2026-01-01"),
      }),
    } as any;

    const prepared = await ctx.service.selectInsightMaterial(
      "insight",
      "approved",
      { provider: "core:discount", asset: "discount", resourceId: "offer" },
      "A welcome offer",
      ctx.access,
      ["discount"],
    );

    await ctx.service.saveMaterialSelection(
      "insight",
      "approved",
      ["discount"],
      "A welcome offer",
      [{ provider: "core:discount", asset: "discount", resourceId: "offer" }],
      ctx.access,
    );

    assert.equal(prepared.asset, "discount");
    assert.equal(prepared.status, "ready");
    assert.equal(prepared.result?.id, "offer");
    assert.deepEqual(prepared.result?.data?.codes, ["RETURN10"]);
    const selection = await ctx.service.materialSelection(
      "insight",
      ctx.access,
    );

    assert.deepEqual(selection?.assets, ["discount"]);
    assert.deepEqual(selection?.materialReferences, [
      { provider: "core:discount", asset: "discount", resourceId: "offer" },
    ]);

    ctx.service.allowedAssets = async () => ["email"];
    assert.deepEqual(
      (await ctx.service.materialSelection("insight", ctx.access))?.assets,
      [],
    );

    assert.deepEqual(
      (await ctx.service.materialSelection("insight", ctx.access))
        ?.materialReferences,
      [],
    );

    await assert.rejects(
      ctx.service.selectInsightMaterial(
        "insight",
        "approved",
        { provider: "core:discount", asset: "discount", resourceId: "offer" },
        "",
        ctx.access,
        ["discount"],
      ),
      /access changed/i,
    );
  });

  it("snapshots a selected discount in the email preparation job", async () => {
    const ctx = emailApproval();
    const insight = data[insightCollections.insights]![0]!;
    insight.detectorId = "retention";
    insight.target = { type: "customer", customerId: "customer" };
    ctx.service.allowedAssets = async () => ["discount", "email", "page"];
    ctx.service.materialDefinitions = async () => [];
    ctx.service.services.catalogService = {
      getDiscount: async (id: string) => ({
        _id: id,
        name: "Offer",
        enabled: true,
        type: "percentage",
        value: 10,
        codes: ["RETURN10"],
        updatedAt: new Date("2026-01-01"),
      }),
    } as any;

    ctx.service.services.avoWorkerService = {
      prepareInsightMaterials: async () => ({}),
    } as any;

    const ref = {
      provider: "core:discount",
      asset: "discount",
      resourceId: "offer",
    };

    await ctx.service.selectInsightMaterial(
      "insight",
      "approved",
      { provider: "core:discount", asset: "discount", resourceId: "offer" },
      "Welcome back",
      ctx.access,
      ["discount", "email"],
    );

    const [first] = await queueInsightPreparation(ctx.service, ctx.access, {
      insightId: "insight",
      revision: "approved",
      assets: ["email"],
      selectionAssets: ["discount", "email"],
      brief: "Welcome back",
      materialReferences: [ref],
    });

    assert.equal(first?.materialBindings?.[0]?.resourceId, "offer");
    assert.equal(
      data[insightCollections.preparationJobs]!.at(-1)?.materialBindings?.[0]
        ?.revision,
      first?.materialBindings?.[0]?.revision,
    );

    const savedEmail = data[insightCollections.preparations]!.find(
      (item) => item._id === first?._id,
    )!;

    savedEmail.status = "ready";
    const added = await queueInsightPreparation(ctx.service, ctx.access, {
      insightId: "insight",
      revision: "approved",
      assets: ["email", "page"],
      selectionAssets: ["discount", "email", "page"],
      brief: "Welcome back",
      materialReferences: [ref],
    });

    assert.equal(added[0]?._id, first?._id);
    const pageJob = data[insightCollections.preparationJobs]!.at(-1)!;
    assert.deepEqual(pageJob.assets, ["page"]);
    assert.deepEqual(pageJob.materialBindings, []);

    const [withoutDiscount] = await queueInsightPreparation(
      ctx.service,
      ctx.access,
      {
        insightId: "insight",
        revision: "approved",
        assets: ["email"],
        brief: "Welcome back",
      },
    );

    assert.notEqual(withoutDiscount?._id, first?._id);
    assert.equal(withoutDiscount?.materialBindings, undefined);
  });

  it("renders discount variables for the selected return customer and blocks a changed offer", async () => {
    const ctx = emailApproval();
    ctx.service.allowedAssets = async () => ["email", "discount"];
    data.appointments = [];
    const insight = data[insightCollections.insights]![0]!;
    insight.detectorId = "retention";
    insight.target = { type: "customer", customerId: "customer" };
    insight.facts = {
      customerId: { value: "customer" },
      lastVisit: { value: new Date(Date.now() - 60 * 86400000).toISOString() },
    };

    ctx.service.services.customersService = {
      getCustomer: async () => ({
        _id: "customer",
        name: "Sam",
        email: "sam@example.com",
      }),
    } as any;

    const discount = {
      _id: "0123456789abcdef01234567",
      name: "Return",
      enabled: true,
      type: "percentage",
      value: 10,
      codes: ["RETURN10"],
      maxUsage: 1,
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    };

    ctx.service.services.catalogService = {
      getDiscount: async () => discount,
    } as any;

    const preparation = data[insightCollections.preparations]![0]!;
    ctx.service.materialDefinitions = async () => [];
    await ctx.service.selectInsightMaterial(
      "insight",
      "approved",
      {
        provider: "core:discount",
        asset: "discount",
        resourceId: discount._id,
      },
      "",
      ctx.access,
      ["discount", "email"],
    );

    preparation.materialBindings = await captureMaterialBindings(
      {
        service: ctx.service,
        access: ctx.access,
        insight: insight as AvoInsight,
        preparation: preparation as never,
        customerId: "customer",
      },
      [
        {
          provider: "core:discount",
          asset: "discount",
          resourceId: discount._id,
        },
      ],
    );

    ctx.input.message.subject =
      "Welcome back: {{discountOffer.valueFormatted}} with {{discountOffer.code}}";

    ctx.input.message.content.data.children = [
      {
        id: "offer-text",
        type: "Text",
        data: {
          style: {},
          props: {
            value: [
              {
                type: "paragraph",
                content: [
                  {
                    text: "Use {{discountOffer.code}} for {{discountOffer.valueFormatted}} off.",
                  },
                ],
              },
            ],
          },
        },
      },
    ] as never[];

    preparation.result = {
      data: {
        content: ctx.input.message.content,
        settings: { subject: ctx.input.message.subject },
      },
    };

    const draft = await ctx.service.emailDraft(preparation._id, ctx.access);
    assert.equal(draft.bindings?.[0]?.provider, "core:discount");
    assert.equal(draft.bindings?.[0]?.resourceId, discount._id);
    assert.match(draft.bindings?.[0]?.revision ?? "", /^[a-f0-9]{64}$/);

    discount.updatedAt = new Date("2026-01-02T00:00:00Z");
    await assert.rejects(
      ctx.service.emailDraft(preparation._id, ctx.access),
      /linked material changed/i,
    );

    discount.updatedAt = new Date("2026-01-01T00:00:00Z");
    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, { ...ctx.input }),
      /linked material changed/i,
    );

    await queueInsightEmail(ctx.service, ctx.access, {
      ...ctx.input,
      reviewedBindings: draft.bindings,
    });

    assert.equal(ctx.sent[0]!.email.to, "sam@example.com");
    assert.equal(ctx.sent[0]!.email.subject, "Welcome back: 10% with RETURN10");
    assert.match(ctx.sent[0]!.email.body, /RETURN10/);
    assert.match(ctx.sent[0]!.email.body, /10%/);
    assert.doesNotMatch(ctx.sent[0]!.email.body, /\{\{discountOffer/);
    data.appointments.push(
      row({
        _id: "other-booking",
        customerId: "another-customer",
        status: "confirmed",
        discount: { id: discount._id },
      }),
    );

    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );

    data.appointments = [];
    discount.updatedAt = new Date("2026-01-02T00:00:00Z");
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );
  });

  it("uses the newly selected discount when reusing an email template", async () => {
    const ctx = emailApproval();
    ctx.service.allowedAssets = async () => ["email", "discount"];
    data.appointments = [];
    const insight = data[insightCollections.insights]![0]!;
    insight.detectorId = "retention";
    insight.target = { type: "customer", customerId: "customer" };
    insight.facts = {
      customerId: { value: "customer" },
      lastVisit: { value: new Date(Date.now() - 60 * 86400000).toISOString() },
    };

    ctx.service.services.customersService = {
      getCustomer: async () => ({
        _id: "customer",
        name: "Sam",
        email: "sam@example.com",
      }),
    } as any;

    const discount = {
      _id: "0123456789abcdef01234567",
      name: "New offer",
      enabled: true,
      type: "percentage",
      value: 20,
      codes: ["NEW20"],
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    };

    ctx.service.services.catalogService = {
      getDiscount: async (id: string) =>
        id === discount._id ? discount : null,
    } as any;

    ctx.service.services.templatesService = {
      getTemplate: async () => ({
        _id: "template",
        type: "email",
        subject: "{{discountOffer.valueFormatted}}: {{discountOffer.code}}",
        value: ctx.input.message.content,
      }),
    } as any;

    ctx.service.materialDefinitions = async () => [];
    await ctx.service.selectInsightMaterial(
      "insight",
      "approved",
      {
        provider: "core:discount",
        asset: "discount",
        resourceId: discount._id,
      },
      "",
      ctx.access,
      ["discount", "email"],
    );

    await assert.rejects(
      ctx.service.prepareEmailFromTemplate(
        "insight",
        "approved",
        "template",
        ctx.access,
      ),
      /select a linked material/i,
    );

    const preparation = await ctx.service.prepareEmailFromTemplate(
      "insight",
      "approved",
      "template",
      ctx.access,
      [
        {
          provider: "core:discount",
          asset: "discount",
          resourceId: discount._id,
        },
      ],
    );

    const draft = await ctx.service.emailDraft(preparation._id, ctx.access);
    assert.deepEqual(draft.target, { customerId: "customer" });
    assert.equal((draft.templateArguments?.discountOffer as any).code, "NEW20");
    assert.equal(
      (draft.templateArguments?.discountOffer as any).valueFormatted,
      "20%",
    );
  });

  it("blocks discount variables on Free before accessing the discount", async () => {
    const ctx = emailApproval();
    let reads = 0;
    ctx.service.services.catalogService = {
      getDiscount: async () => {
        reads++;
        return null;
      },
    } as any;

    await assert.rejects(
      resolveDiscountTemplateResource(
        ctx.service.services,
        {
          ...ctx.access.user,
          subscriptionPlanTier: "free",
          feesExempt: false,
        },
        "0123456789abcdef01234567",
      ),
      /access is unavailable/i,
    );

    assert.equal(reads, 0);
  });

  it("handles an app binding that supplies arguments without a URL", async () => {
    const ctx = emailApproval();
    let version = "v1";
    const asset = "app:points-install:balance" as const;
    const app = row({
      _id: "points-install",
      name: "points",
      status: "connected",
      scopes: ["avo-insight-material-provider"],
      provider: {
        getInsightMaterialAssets: () => [
          {
            asset,
            label: "test",
            permissions: [],
            bindingArgumentRoots: ["loyalty"],
          },
        ],
        resolveInsightMaterialBinding: async (
          _app: unknown,
          _asset: unknown,
          id: string,
        ) => ({
          arguments: {
            loyalty: { points: id === "points-record" ? "42" : "99" },
          },
          version,
        }),
      },
    });

    apps = [app];
    ctx.access.accessibleAppIds.add(app._id);
    ctx.service.allowedAssets = async () => ["email", asset];
    data[insightCollections.insights]![0]!.actions = [
      { id: "prepare", kind: "prepare", assets: ["email", asset] },
    ];

    data[insightCollections.preparations]!.push(
      row({
        _id: "points-material",
        insightId: "insight",
        revision: "approved",
        asset,
        status: "ready",
        createdAt: new Date("2026-01-01T00:00:00Z"),
        result: { id: "points-record", data: { appId: app._id } },
      }),
    );

    ctx.input.message.subject = "You have {{loyalty.points}} points";
    data[insightCollections.preparations]![0]!.result = {
      data: {
        content: ctx.input.message.content,
        settings: { subject: ctx.input.message.subject },
      },
    };

    ctx.service.services.templatesService = {
      getTemplate: async () => ({
        _id: "template",
        type: "email",
        subject: ctx.input.message.subject,
        value: ctx.input.message.content,
      }),
    } as any;

    data[insightCollections.preparations]!.push(
      row({
        _id: "newer-points",
        insightId: "insight",
        revision: "approved",
        asset,
        status: "ready",
        createdAt: new Date("2026-02-01T00:00:00Z"),
        result: { id: "newer-record", data: { appId: app._id } },
      }),
    );

    const reused = await ctx.service.prepareEmailFromTemplate(
      "insight",
      "approved",
      "template",
      ctx.access,
      [{ provider: `app:${app._id}`, asset, resourceId: "points-record" }],
    );

    assert.equal(reused.materialBindings?.[0]?.provider, `app:${app._id}`);
    const reusedDraft = await ctx.service.emailDraft(reused._id, ctx.access);
    assert.equal((reusedDraft.templateArguments?.loyalty as any).points, "42");
    version = "v2";
    await assert.rejects(
      ctx.service.emailDraft(reused._id, ctx.access),
      /material changed/i,
    );

    version = "v1";
    data[insightCollections.preparations] = data[
      insightCollections.preparations
    ]!.filter((item) => item._id !== "newer-points");

    const draft = await ctx.service.emailDraft(
      ctx.input.preparationId,
      ctx.access,
    );

    assert.equal((draft.templateArguments?.loyalty as any).points, "42");
    assert.deepEqual(Object.keys(draft.bindings![0]!).sort(), [
      "asset",
      "provider",
      "resourceId",
      "revision",
    ]);

    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, {
        ...ctx.input,
        reviewedBindings: [
          { ...draft.bindings![0]!, resourceId: "other-record" },
        ],
      }),
      /linked material is no longer available/i,
    );

    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, {
        ...ctx.input,
        reviewedBindings: [
          { ...draft.bindings![0]!, revision: "0".repeat(64) },
        ],
      }),
      /linked material changed/i,
    );

    ctx.access.accessibleAppIds.delete(app._id);
    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, {
        ...ctx.input,
        reviewedBindings: draft.bindings,
      }),
      /no longer accessible/i,
    );

    ctx.access.accessibleAppIds.add(app._id);
    const execution = await queueInsightEmail(ctx.service, ctx.access, {
      ...ctx.input,
      reviewedBindings: draft.bindings,
    });

    assert.equal(ctx.sent[0]!.email.subject, "You have 42 points");
    assert.equal(execution.bindings?.[0]?.provider, "app:points-install");
    apps = [];
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );

    apps = [app];
    version = "v2";
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );

    version = "v1";
    app.provider.resolveInsightMaterialBinding = async () => ({
      arguments: {},
      version,
    });

    await assert.rejects(
      ctx.service.emailDraft(ctx.input.preparationId, ctx.access),
      /required material argument/i,
    );
  });

  it("rejects colliding template argument roots from different materials", () => {
    const material = (provider: string) => ({
      binding: {
        provider,
        asset: "asset",
        resourceId: "id",
        revision: "revision",
      },
      arguments: { shared: { value: provider } },
    });

    assert.throws(
      () => mergeBindingArguments([material("one"), material("two")]),
      /arguments conflict/i,
    );
  });

  it("uses stable, type-sensitive revisions for material arguments", () => {
    const bind = (args: Record<string, unknown>) =>
      materialBindingFromArguments("app:test", "app:test:item", "id", args, [
        "data",
      ]).binding.revision;

    assert.equal(
      bind({ data: { a: 1, b: 2 } }),
      bind({ data: { b: 2, a: 1 } }),
    );

    assert.notEqual(
      bind({ data: new Date("2026-01-01T00:00:00Z") }),
      bind({ data: "2026-01-01T00:00:00.000Z" }),
    );

    assert.throws(
      () => bind({ data: Number.NaN }),
      /invalid material arguments/i,
    );
  });

  it("sends a milestone message for one customer and rechecks the milestone at delivery", async () => {
    const ctx = emailApproval();
    const lastVisit = new Date(Date.now() - 2 * 86400000);
    data.appointments = Array.from({ length: 10 }, (_, i) => ({
      ...appointment(`milestone-${i}`, 2),
      dateTime: new Date(+lastVisit - i * 20 * 86400000),
    }));

    const insight = data[insightCollections.insights]![0]!;
    insight.detectorId = "milestone";
    insight.target = { type: "customer", customerId: "customer" };
    insight.facts = {
      customerId: { value: "customer" },
      lastVisit: { value: lastVisit.toISOString() },
      visits: { value: 10 },
    };

    ctx.service.services.customersService = {
      getCustomer: async () => ({
        _id: "customer",
        name: "Sam",
        email: "sam@example.com",
      }),
    } as any;

    const execution = await queueInsightEmail(
      ctx.service,
      ctx.access,
      ctx.input,
    );

    assert.equal(ctx.sent[0]!.email.to, "sam@example.com");
    assert.equal(ctx.sent[0]!.customerId, "customer");
    assert.equal(ctx.sent[0]!.appointmentId, undefined);
    assert.equal(ctx.sent[0]!.idempotencyKey, execution._id);

    // Future appointments do not invalidate a celebration of an earlier milestone.
    data.appointments.push({
      ...appointment("future", -2),
      dateTime: new Date(Date.now() + 2 * 86400000),
    });

    data.appointments[0]!.status = "canceled";
    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      false,
    );

    data.appointments[0]!.status = "confirmed";
    data.appointments.push({
      ...appointment("in-progress", 0),
      dateTime: new Date(Date.now() - 10 * 60000),
    });

    assert.equal(
      (
        await claimInsightEmailDispatch(
          organizationId,
          ctx.service.services,
          ctx.sent[0]!,
        )
      ).shouldSend,
      true,
    );
  });

  it("does not approve a return message when the customer has already booked", async () => {
    const ctx = emailApproval();
    data[insightCollections.insights]![0]!.detectorId = "retention";
    data[insightCollections.insights]![0]!.target = {
      type: "customer",
      customerId: "customer",
    };

    data[insightCollections.insights]![0]!.facts = {
      customerId: { value: "customer" },
      lastVisit: { value: new Date(Date.now() - 60 * 86400000).toISOString() },
    };

    ctx.service.services.customersService = {
      getCustomer: async () => ({
        _id: "customer",
        name: "Sam",
        email: "sam@example.com",
      }),
    } as any;

    data.appointments = [
      {
        ...appointment("new-booking", -2),
        dateTime: new Date(Date.now() + 2 * 86400000),
      },
    ];

    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, ctx.input),
      /booking changed/,
    );

    assert.equal(ctx.sent.length, 0);
  });

  for (const change of [
    "revision",
    "balance",
    "organization",
    "material",
    "access",
    "intent",
  ] as const) {
    it(`rejects email approval when ${change} no longer matches`, async () => {
      const ctx = emailApproval();
      if (change === "revision") ctx.input.revision = "old";
      if (change === "balance") data.appointments[0]!.totalPrice = 0;
      if (change === "organization") {
        data[insightCollections.preparations]![0]!.organizationId = "other";
      }

      if (change === "material") {
        data[insightCollections.preparations]![0]!.status = "failed";
      }

      if (change === "access") ctx.service.allowedAssets = async () => [];
      if (change === "intent") {
        data[insightCollections.insights]![0]!.detectorId = "retention";
      }

      await assert.rejects(
        queueInsightEmail(ctx.service, ctx.access, ctx.input),
      );

      assert.equal(ctx.sent.length, 0);
      assert.equal(data[insightCollections.executions]!.length, 0);
    });
  }

  it("does not repeat an email when the queue outcome is uncertain", async () => {
    const ctx = emailApproval();
    ctx.service.services.notificationService.sendEmail = async () => {
      throw new Error("Queue connection lost");
    };

    await assert.rejects(
      queueInsightEmail(ctx.service, ctx.access, ctx.input),
      /Queue connection lost/,
    );

    ctx.service.services.notificationService.sendEmail = async (email) => {
      ctx.sent.push(email);
    };

    const repeated = await queueInsightEmail(
      ctx.service,
      ctx.access,
      ctx.input,
    );

    assert.equal(repeated.status, "unknown");
    assert.equal(ctx.sent.length, 0);
  });

  it("skips delivery when the balance or recipient changes after approval", async () => {
    const email = pendingReminder();
    data.appointments[0]!.totalPrice = 0;
    assert.equal(
      (await claimInsightEmailDispatch(organizationId, services, email))
        .shouldSend,
      false,
    );

    data.appointments[0]!.totalPrice = 90;
    email.email.to = "changed@example.com";
    assert.equal(
      (await claimInsightEmailDispatch(organizationId, services, email))
        .shouldSend,
      false,
    );
  });

  for (const role of ["staff", "coordinator"] as const) {
    it(`skips delivery after the approving member becomes ${role}`, async () => {
      const email = pendingReminder();
      const restricted = {
        ...services,
        teamService: {
          ...services.teamService,
          getMemberById: async () => ({
            _id: "member",
            role,
            status: "active",
          }),
        },
      } as unknown as IServicesContainer;

      restricted.avoInsightsService = new AvoInsightsService(
        organizationId,
        restricted,
      );

      assert.equal(
        (await claimInsightEmailDispatch(organizationId, restricted, email))
          .shouldSend,
        false,
      );
    });
  }
});

describe("background material preparation", () => {
  it("discovers app-defined materials and dispatches app actions without core app names", async () => {
    const app = row({
      _id: "custom-install",
      name: "custom-content",
      status: "connected",
    });

    const asset = "app:custom-install:brochure" as const;
    let actionRuns = 0;
    const provider = {
      getInsightMaterialAssets: () => [
        {
          asset,
          label: "app_custom_admin.materials.brochure",
          permissions: [{ resource: "page", action: "update" }],
        },
      ],
      saveInsightMaterial: async () => ({
        id: "saved",
        editHref: "/dashboard/custom-content/saved",
      }),
      getInsightActionKinds: () => ["review-brochure"],
      executeInsightAction: async () => {
        actionRuns++;
      },
    };

    const scoped = {
      ...services,
      organizationService: {
        getOrganization: async () => ({ feesExempt: true }),
      },
      connectedAppsService: {
        ...services.connectedAppsService,
        getAppsByScope: async () => [app],
        getApp: async () => app,
        getAppService: async () => ({ service: provider }),
      },
    } as unknown as IServicesContainer;

    const access = {
      user: {
        organizationId,
        memberId: "owner",
        role: "owner",
        subscriptionPlanTier: "studio",
      } as SessionUser,
      accessibleAppIds: new Set([app._id]),
    };

    const service = new AvoInsightsService(organizationId, scoped);
    const definitions = await service.materialDefinitions(access);
    assert.equal(
      definitions.find((material) => material.asset === asset)?.label,
      "app_custom_admin.materials.brochure",
    );

    assert.ok(
      !(
        await service.materialDefinitions({
          ...access,
          accessibleAppIds: new Set(),
        })
      ).some((material) => material.asset === asset),
    );

    assert.equal(
      (await savePreparedAppAsset(scoped, asset, { appId: app._id })).id,
      "saved",
    );

    const candidate = {
      detectorId: "app:custom-install:opportunity",
      notifications: {
        dashboard: {
          title: { key: "app_custom_admin.newInsight" },
          message: { key: "app_custom_admin.opportunity" },
        },
        push: {
          title: { key: "app_custom_admin.newInsight" },
          message: { key: "app_custom_admin.opportunity" },
        },
      },
      occurrenceKey: "one",
      target: { type: "company" },
      materials: {
        [`app:${app._id}:brochure`]: { preferredAction: "save-draft" },
      },
      category: "marketing",
      priority: "normal",
      facts: {},
      entityRefs: [],
      memberIds: [],
      permissions: [],
      expiresAt: new Date(+now + 86400000),
      appIds: [app._id],
      actions: [
        {
          id: "review",
          kind: "app",
          appId: app._id,
          appActionId: "review-brochure",
          permissions: [{ resource: "page", action: "update" }],
        },
      ],
    } as InsightCandidate;

    // Contextual app providers can offer a material without changing a core detector.
    Object.assign(provider, {
      getInsightMaterialAssetsForInsight: (
        _app: unknown,
        insight: InsightCandidate,
      ) =>
        insight.facts.offer?.value === 1 &&
        insight.target.type === "company" &&
        insight.materials[asset]?.preferredAction === "save-draft"
          ? provider.getInsightMaterialAssets()
          : [],
    });

    const matching: AvoInsight = {
      ...candidate,
      _id: "contextual",
      organizationId,
      status: "active",
      revision: "rev",
      createdAt: now,
      updatedAt: now,
      evaluatedAt: now,
      facts: { offer: { value: 1 } },
    };

    assert.ok((await service.allowedAssets(matching, access)).includes(asset));
    assert.ok(
      !(
        await service.allowedAssets({ ...matching, facts: {} }, access)
      ).includes(asset),
    );

    assert.ok(
      !(
        await service.allowedAssets(matching, {
          ...access,
          accessibleAppIds: new Set(),
        })
      ).includes(asset),
    );

    const context = { organizationId, services: scoped, now };
    const actions = await availableAppInsightActions(
      context,
      candidate,
      access,
    );

    assert.equal(actions.length, 1);
    await executeAppInsightAction(context, candidate, actions[0]!);
    assert.equal(actionRuns, 1);
    assert.equal(
      (
        await availableAppInsightActions(context, candidate, {
          ...access,
          accessibleAppIds: new Set(),
        })
      ).length,
      0,
    );
  });

  it("links activity, dashboard and push outcomes to the same insight for the requesting admin", async () => {
    const definition =
      AVO_INSIGHT_EVENT_DEFINITIONS["avoInsight.materialsPrepared"]!;

    const envelope = {
      id: "event",
      type: "avoInsight.materialsPrepared",
      organizationId,
      createdAt: now,
      source: { actor: "system" as const },
      payload: {
        jobId: "job",
        insightId: "insight",
        memberId: "member",
        readyCount: 2,
        failedCount: 1,
      },
    };

    assert.equal(typeof definition.recordActivity, "function");
    if (
      !definition.recordActivity ||
      !definition.dashboardNotification ||
      !definition.pushNotification
    ) {
      throw new Error("Missing outcome handlers");
    }

    const activity = await definition.recordActivity(
      envelope,
      services,
      async () => db as never,
    );

    const dashboard = await definition.dashboardNotification(
      envelope,
      services,
      async () => db as never,
    );

    const push = await definition.pushNotification(
      envelope,
      services,
      async () => db as never,
    );

    assert.ok(activity);
    assert.equal(
      activity.link,
      "/dashboard?activeTab=avo-insights&insight=insight",
    );

    assert.equal(dashboard?.toast?.action?.href, activity.link);
    assert.equal(push?.url, activity.link);
    assert.deepEqual(push?.audience?.memberIds, ["member"]);
    assert.deepEqual(dashboard?.audience?.requiredPermissions, [
      { resource: "settings", action: "update" },
    ]);

    assert.equal(dashboard?.toast?.type, "warning");
  });

  function setup() {
    const queued: Row[] = [];
    const emitted: Row[] = [];
    let rejectQueue = false;
    const workerServices = {
      ...services,
      organizationService: {
        getOrganization: async () => ({ slug: "studio", feesExempt: true }),
      },
      avoWorkerService: {
        prepareInsightMaterials: async (jobId: string) => {
          const job = { preparationJobId: jobId };
          if (rejectQueue) throw new Error("Queue unavailable");

          queued.push(job);
          return { ...job, id: "job", createdAt: new Date() };
        },
      },
      eventService: {
        emit: async (type: string, payload: Row) => {
          emitted.push({ type, payload });
        },
      },
    } as unknown as IServicesContainer;

    const service = new AvoInsightsService(organizationId, workerServices);
    service.get = async () =>
      ({ _id: "insight", revision: "rev" }) as AvoInsight;

    service.allowedAssets = async () => ["email", "social", "page"];
    const access = {
      user: {
        id: "user",
        organizationId,
        memberId: "member",
        role: "owner",
        memberStatus: "active",
        language: "en",
      } as SessionUser,
      accessibleAppIds: new Set<string>(),
    };

    const input = {
      insightId: "insight",
      revision: "rev",
      assets: ["email", "social"] as const,
      brief: "Holiday message",
    };

    return {
      service,
      access,
      input: { ...input, assets: [...input.assets] },
      queued,
      emitted,
      workerServices,
      failQueue: () => {
        rejectQueue = true;
      },
    };
  }

  it("saves queued materials and returns before generation, with a protected worker job", async () => {
    const ctx = setup();
    const results = await queueInsightPreparation(
      ctx.service,
      ctx.access,
      ctx.input,
    );

    assert.deepEqual(
      results.map((item) => item.status),
      ["queued", "queued"],
    );

    assert.equal(data[insightCollections.preparations]?.length, 2);
    assert.ok(ctx.queued[0]?.preparationJobId);
    const job = data[insightCollections.preparationJobs]![0]!;
    assert.equal(job.preparationIds.length, 2);
    for (const record of results) {
      assert.equal(job.attemptIds[record._id], record.attemptId);
    }
  });

  it("remembers each user's latest material selection and brief, including when materials already exist", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    assert.deepEqual(
      (await ctx.service.materialSelection("insight", ctx.access))?.assets,
      ctx.input.assets,
    );

    assert.equal(
      (await ctx.service.materialSelection("insight", ctx.access))?.brief,
      ctx.input.brief,
    );

    const other = {
      ...ctx.access,
      user: { ...ctx.access.user, memberId: "other-member" },
    };

    assert.equal(await ctx.service.materialSelection("insight", other), null);
    await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      assets: ["email"],
    });

    assert.deepEqual(
      (await ctx.service.materialSelection("insight", ctx.access))?.assets,
      ["email"],
    );

    assert.equal(ctx.queued.length, 1);
    await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      brief: "",
      assets: ["social"],
    });

    assert.equal(
      (await ctx.service.materialSelection("insight", ctx.access))?.brief,
      "",
    );
  });

  it("preserves the original selection on retry and filters materials that are no longer accessible", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      assets: ["email"],
      brief: "Retry only this",
      rememberSelection: false,
    });

    assert.deepEqual(
      (await ctx.service.materialSelection("insight", ctx.access))?.assets,
      ctx.input.assets,
    );

    assert.equal(
      (await ctx.service.materialSelection("insight", ctx.access))?.brief,
      ctx.input.brief,
    );

    ctx.service.allowedAssets = async () => ["email"];
    assert.deepEqual(
      (await ctx.service.materialSelection("insight", ctx.access))?.assets,
      ["email"],
    );
  });

  it("deduplicates concurrent requests and preserves ready results for later visits", async () => {
    const ctx = setup();
    const [first, second] = await Promise.all([
      queueInsightPreparation(ctx.service, ctx.access, ctx.input),
      queueInsightPreparation(ctx.service, ctx.access, ctx.input),
    ]);

    assert.deepEqual(
      first.map((item) => item._id),
      second.map((item) => item._id),
    );

    assert.equal(data[insightCollections.preparations]?.length, 2);
    assert.equal(ctx.queued.length, 1);
    for (const record of data[insightCollections.preparations]!) {
      record.status = "ready";
      record.result = { data: { content: "saved draft" } };
    }

    const returning = await queueInsightPreparation(
      ctx.service,
      ctx.access,
      ctx.input,
    );

    assert.equal(returning[0]?.result?.data?.content, "saved draft");
    assert.equal(ctx.queued.length, 1);
  });

  it("prepares additional materials while preserving matching ready drafts", async () => {
    const ctx = setup();
    const first = await queueInsightPreparation(
      ctx.service,
      ctx.access,
      ctx.input,
    );

    for (const record of data[insightCollections.preparations]!) {
      record.status = "ready";
      record.result = { data: { text: "Keep this draft" } };
    }

    const added = await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      assets: ["email", "social", "page"],
    });

    assert.equal(added[0]!._id, first[0]!._id);
    assert.equal(added[0]!.status, "ready");
    assert.equal(added[0]!.result?.data?.text, "Keep this draft");
    assert.equal(data[insightCollections.preparations]!.length, 3);
    const job = data[insightCollections.preparationJobs]!.at(-1)!;
    assert.deepEqual(job.assets, ["page"]);
  });

  it("uses a changed brief to generate a new version and supports explicit regeneration", async () => {
    const ctx = setup();
    const [first] = await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      assets: ["email"],
    });

    const original = data[insightCollections.preparations]![0]!;
    original.status = "ready";
    original.result = { data: { text: "Original draft" } };
    const [changed] = await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      assets: ["email"],
      brief: "New instructions",
    });

    assert.notEqual(changed!._id, first!._id);
    assert.equal(changed!.status, "queued");
    const changedRecord = data[insightCollections.preparations]!.find(
      (p) => p._id === changed!._id,
    )!;

    changedRecord.status = "ready";
    changedRecord.createdAt = new Date(+original.createdAt + 1);
    const [regenerated] = await queueInsightPreparation(
      ctx.service,
      ctx.access,
      {
        ...ctx.input,
        assets: ["email"],
        brief: "New instructions",
        regenerate: true,
      },
    );

    assert.notEqual(regenerated!._id, changed!._id);
    assert.equal(regenerated!.status, "queued");
    assert.equal(original.status, "ready");
    assert.equal(original.result.data.text, "Original draft");
    assert.equal(changedRecord.status, "ready");
    // Even an explicit regeneration reuses an attempt that is already running.
    const [running] = await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      assets: ["email"],
      brief: "New instructions",
      regenerate: true,
    });

    assert.equal(running!._id, regenerated!._id);
  });

  it("deduplicates concurrent regenerations and retries failed versions without losing the original", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      assets: ["email"],
    });

    const original = data[insightCollections.preparations]![0]!;
    original.status = "ready";
    original.result = { data: { text: "Saved original" } };
    const input = {
      ...ctx.input,
      assets: ["email"] as InsightAsset[],
      regenerate: true,
      rememberSelection: false,
    };

    const [first, duplicate] = await Promise.all([
      queueInsightPreparation(ctx.service, ctx.access, input),
      queueInsightPreparation(ctx.service, ctx.access, input),
    ]);

    assert.equal(first[0]!._id, duplicate[0]!._id);
    assert.equal(ctx.queued.length, 2);
    const failed = data[insightCollections.preparations]!.find(
      (p) => p._id === first[0]!._id,
    )!;

    failed.status = "failed";
    const oldAttempt = failed.attemptId;
    const [retry] = await queueInsightPreparation(
      ctx.service,
      ctx.access,
      input,
    );

    assert.equal(retry!._id, failed._id);
    assert.notEqual(retry!.attemptId, oldAttempt);
    assert.equal(original.status, "ready");
    assert.equal(original.result.data.text, "Saved original");
  });

  it("records queue failures and can retry the same material with a new attempt", async () => {
    const ctx = setup();
    ctx.failQueue();
    await assert.rejects(
      queueInsightPreparation(ctx.service, ctx.access, ctx.input),
      /Queue unavailable/,
    );

    const oldAttempt = data[insightCollections.preparations]![0]!.attemptId;
    assert.equal(data[insightCollections.preparations]![0]!.status, "failed");
    const retry = setup();
    const results = await queueInsightPreparation(
      retry.service,
      retry.access,
      retry.input,
    );

    assert.equal(results[0]?.status, "queued");
    assert.notEqual(results[0]?.attemptId, oldAttempt);
    assert.equal(results[0]?.error, undefined);
  });

  it("rejects changed evidence and unauthorized material types before queuing", async () => {
    const ctx = setup();
    await assert.rejects(
      queueInsightPreparation(ctx.service, ctx.access, {
        ...ctx.input,
        revision: "old",
      }),
      /Insight changed/,
    );

    await assert.rejects(
      queueInsightPreparation(ctx.service, ctx.access, {
        ...ctx.input,
        assets: ["app:missing:design"],
      }),
      /not available/,
    );

    assert.equal(ctx.queued.length, 0);
  });

  it("runs in the worker, persists results before notifying, and rejects cross-organization jobs", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    const job = data[insightCollections.preparationJobs]![0]!;
    await assert.rejects(
      processInsightPreparationJob(
        "other-org",
        ctx.workerServices,
        job._id,
        async () => {},
      ),
      /organization/,
    );

    let runs = 0;
    await processInsightPreparationJob(
      organizationId,
      ctx.workerServices,
      job._id,
      async () => {
        runs++;
        for (const item of data[insightCollections.preparations]!) {
          item.status = "ready";
          item.result = { data: { text: "Private draft" } };
        }
      },
    );

    assert.equal(job.status, "ready");
    assert.equal(ctx.emitted.length, 1);
    await processInsightPreparationJob(
      organizationId,
      ctx.workerServices,
      job._id,
      async () => {
        runs++;
      },
    );

    assert.equal(runs, 1);
  });

  it("recovers interrupted materials and preserves completed results", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    const job = data[insightCollections.preparationJobs]![0]!;
    job.status = "preparing";
    const [ready, interrupted] = data[insightCollections.preparations]!;
    ready!.status = "ready";
    ready!.result = { data: { text: "Previously completed" } };
    interrupted!.status = "preparing";
    await processInsightPreparationJob(
      organizationId,
      ctx.workerServices,
      job._id,
      async () => {
        assert.equal(ready!.status, "ready");
        assert.equal(interrupted!.status, "queued");
        interrupted!.status = "ready";
      },
    );

    assert.equal(ready!.result.data.text, "Previously completed");
    assert.equal(job.status, "ready");
    assert.equal(ctx.emitted[0]!.payload.readyCount, 2);
  });

  it("rethrows infrastructure failures and resumes only unfinished drafts on the next worker attempt", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    const job = data[insightCollections.preparationJobs]![0]!;
    const [ready, interrupted] = data[insightCollections.preparations]!;
    const error = Object.assign(new Error("Connection lost"), {
      name: "MongoNetworkError",
    });

    await assert.rejects(
      processInsightPreparationJob(
        organizationId,
        ctx.workerServices,
        job._id,
        async () => {
          ready!.status = "ready";
          ready!.result = { data: { text: "Keep this draft" } };
          interrupted!.status = "preparing";
          throw error;
        },
      ),
      (actual) => actual === error,
    );

    assert.equal(job.status, "queued");
    assert.equal(interrupted!.status, "preparing");
    assert.equal(ctx.emitted.length, 0);
    await processInsightPreparationJob(
      organizationId,
      ctx.workerServices,
      job._id,
      async () => {
        assert.equal(ready!.status, "ready");
        assert.equal(interrupted!.status, "queued");
        interrupted!.status = "ready";
      },
    );

    assert.equal(ready!.result.data.text, "Keep this draft");
    assert.equal(job.status, "ready");
    assert.equal(ctx.emitted.length, 1);
  });

  it("records exhausted infrastructure failures while preserving completed drafts", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    const job = data[insightCollections.preparationJobs]![0]!;
    const [ready, interrupted] = data[insightCollections.preparations]!;
    ready!.status = "ready";
    const error = new Error("Storage unavailable");
    await assert.rejects(
      processInsightPreparationJob(
        organizationId,
        ctx.workerServices,
        job._id,
        async () => {
          throw error;
        },
        { finalAttempt: true },
      ),
      (actual) => actual === error,
    );

    assert.equal(ready!.status, "ready");
    assert.equal(interrupted!.status, "failed");
    assert.equal(interrupted!.error, error.message);
    assert.equal(job.status, "failed");
    assert.equal(ctx.emitted[0]!.payload.failedCount, 1);
  });

  it("makes stale attempts retryable while recent heartbeats still block duplicate preparation", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    const stale = data[insightCollections.preparations]![0]!;
    stale.status = "preparing";
    stale.updatedAt = new Date(Date.now() - 21 * 60_000);
    assert.equal(isInsightPreparationRunning(stale as any), false);
    const oldAttempt = stale.attemptId;
    const recent = data[insightCollections.preparations]![1]!;
    assert.equal(isInsightPreparationRunning(recent as any), true);
    const retry = await queueInsightPreparation(ctx.service, ctx.access, {
      ...ctx.input,
      assets: ["email"],
    });

    assert.notEqual(retry[0]!.attemptId, oldAttempt);
    assert.equal(retry[0]!.status, "queued");
    assert.equal(isInsightPreparationRunning(retry[0]!), true);
  });

  it("records revoked access as failure without overwriting a newer retry", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    const job = data[insightCollections.preparationJobs]![0]!;
    const newer = data[insightCollections.preparations]![1]!;
    newer.attemptId = "new-owner-attempt";
    await processInsightPreparationJob(
      organizationId,
      ctx.workerServices,
      job._id,
      async () => {
        throw new InsightPreparationRejectedError("Forbidden");
      },
    );

    assert.equal(data[insightCollections.preparations]![0]!.status, "failed");
    assert.equal(newer.status, "queued");
    assert.equal(ctx.emitted[0]!.payload.failedCount, 1);
  });

  it("publishes completion through the event pipeline once results are persisted", async () => {
    const ctx = setup();
    await queueInsightPreparation(ctx.service, ctx.access, ctx.input);
    const job = data[insightCollections.preparationJobs]![0]!;
    job.status = "failed";
    data[insightCollections.preparations]![0]!.status = "ready";
    data[insightCollections.preparations]![1]!.status = "failed";
    await notifyInsightPreparationOutcome(
      ctx.workerServices,
      job._id,
      organizationId,
    );

    await notifyInsightPreparationOutcome(
      ctx.workerServices,
      job._id,
      organizationId,
    );

    assert.equal(ctx.emitted.length, 1);
    assert.equal(ctx.emitted[0]!.type, "avoInsight.materialsPrepared");
    assert.equal(ctx.emitted[0]!.payload.readyCount, 1);
    assert.equal(ctx.emitted[0]!.payload.failedCount, 1);
    assert.equal(ctx.emitted[0]!.payload.insightId, "insight");
  });
});
