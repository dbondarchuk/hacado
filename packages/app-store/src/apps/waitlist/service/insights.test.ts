import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { findWaitlistDemand, waitlistInsightDetectors } from "./insights";

type Row = Record<string, any>;
const data: Record<string, Row[]> = {};
const now = new Date("2026-06-15T15:00:00Z");
const organizationId = "org";

function value(row: Row, path: string): any {
  return path.split(".").reduce((a, key) => a?.[key], row);
}

function matches(row: Row, filter: Row): boolean {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$and") return expected.every((f: Row) => matches(row, f));
    if (key === "$or") return expected.some((f: Row) => matches(row, f));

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
    sort() {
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
      find: (filter: Row = {}) =>
        cursor(rows.filter((r) => matches(r, filter))),
      findOne: async (filter: Row) =>
        rows.find((r) => matches(r, filter)) ?? null,
      countDocuments: async (filter: Row) =>
        rows.filter((r) => matches(r, filter)).length,
      aggregate: (pipeline: Row[] = [], options: Row = {}) => {
        if (
          name === "appointments-history" &&
          options.comment === "avo-rescheduled-windows"
        ) {
          return cursor(
            rows
              .filter((item) => matches(item, pipeline[0]!.$match))
              .flatMap((item) => {
                const appointment = (data.appointments ?? []).find(
                  (entry) =>
                    entry._id === item.appointmentId &&
                    entry.organizationId === item.organizationId,
                );

                return appointment
                  ? [
                      {
                        memberId: appointment.memberId,
                        duration: appointment.totalDuration,
                        start: item.data.oldDateTime,
                      },
                    ]
                  : [];
              }),
          );
        }

        if (
          name === "waitlist" &&
          ["avo-waitlist-entries", "avo-waitlist-demand"].includes(
            options.comment,
          )
        ) {
          const parts = pipeline[0]!.$match.$and as Row[];
          const base = parts[0]!;
          const filtered = rows.filter((item) => {
            if (!matches(item, base)) return false;

            for (const part of parts.slice(2)) {
              if (part.memberId && item.memberId !== part.memberId) {
                return false;
              }

              if (part.optionId && item.optionId !== part.optionId) {
                return false;
              }

              if (part.$or && !item.asSoonAsPossible) {
                const date = part.$or[1].dates.$elemMatch.date;
                if (
                  !(item.dates ?? []).some(
                    (value: Row) =>
                      value.date >= date.$gte && value.date <= date.$lte,
                  )
                ) {
                  return false;
                }
              }
            }

            return true;
          });

          if (options.comment === "avo-waitlist-entries") {
            return cursor(filtered);
          }

          const groups = new Map<string, Row[]>();
          for (const entry of filtered) {
            if (entry.optionId && entry.memberId && entry.service?.name) {
              groups.set(entry.optionId, [
                ...(groups.get(entry.optionId) ?? []),
                entry,
              ]);
            }
          }

          return cursor(
            [...groups].flatMap(([optionId, items]) =>
              items.length < 3
                ? []
                : [
                    {
                      optionId,
                      serviceName: items[0]!.service.name,
                      count: items.length,
                      memberIds: [
                        ...new Set(items.map((item) => item.memberId)),
                      ],
                      entryIds: items.map((item) => item._id),
                    },
                  ],
            ),
          );
        }

        return cursor([
          { paginatedResults: rows, totalCount: [{ count: rows.length }] },
        ]);
      },
    };
  },
};

let apps: Row[] = [];
let availability: Date[] = [];
let stillFree = true;

function row(fields: Row): Row {
  return { organizationId, ...fields };
}

const services = {
  connectedAppsService: {
    getApps: async () => apps,
    getApp: async (id: string) => apps.find((app) => app._id === id),
    getAppServiceProps: () => ({ getDbConnection: async () => db }),
  },
  configurationService: {
    getConfiguration: async () => ({ timeZone: "America/Toronto" }),
  },
  teamService: {
    getActiveMembers: async () => [{ _id: "member", name: "Alex" }],
  },
  bookingService: {
    getAvailability: async () => availability,
    verifyTimeAvailability: async () => stillFree,
    getAppointment: async (id: string) =>
      data.appointments?.find((a) => a._id === id),
  },
} as unknown as IServicesContainer;

const context = () => ({ organizationId, services, now });

async function detect(_id: string) {
  return (
    await Promise.all(
      apps
        .filter((a) => a.name === "waitlist" && a.status === "connected")
        .map((app) =>
          waitlistInsightDetectors(app as never)[0]!.detect(context()),
        ),
    )
  ).flat();
}

beforeEach(() => {
  Object.keys(data).forEach((k) => delete data[k]);
  apps = [];
  availability = [];
  stillFree = true;
});

describe("waitlist insights", () => {
  it("reports demand only when three entries have no matching slot", async () => {
    const app = row({
      _id: "waitlist-app",
      name: "waitlist",
      status: "connected",
    });

    data.waitlist = Array.from({ length: 3 }, (_, i) =>
      row({
        _id: `entry-${i}`,
        appId: app._id,
        optionId: "service",
        memberId: "member",
        customerId: `customer-${i}`,
        status: "active",
        asSoonAsPossible: true,
        service: { name: "Treatment", duration: 60 },
      }),
    );

    const [demand] = await findWaitlistDemand(context(), app as never);
    assert.equal(demand?.facts.matches?.value, 3);
    assert.deepEqual(
      demand?.actions?.map(({ label, href }) => ({ label, href })),
      [
        {
          label: "app_waitlist_admin.notifications.viewWaitlist",
          href: "/dashboard?activeTab=waitlist",
        },
        {
          label: "admin.dashboard.overview.openCalendar",
          href: "/dashboard?activeTab=calendar",
        },
      ],
    );

    availability = [new Date(+now + 3600000)];
    assert.equal((await findWaitlistDemand(context(), app as never)).length, 0);
    availability = [];
    data.waitlist.pop();
    assert.equal((await findWaitlistDemand(context(), app as never)).length, 0);
  });

  it("checks waitlist date and time preferences against availability", async () => {
    const app = row({
      _id: "waitlist-app",
      name: "waitlist",
      status: "connected",
    });

    data.waitlist = Array.from({ length: 3 }, (_, i) =>
      row({
        _id: `entry-${i}`,
        appId: app._id,
        optionId: "service",
        memberId: "member",
        status: "active",
        asSoonAsPossible: false,
        dates: [{ date: "2026-06-16", time: ["morning"] }],
        service: { name: "Treatment", duration: 60 },
      }),
    );

    availability = [new Date("2026-06-16T19:00:00Z")];
    assert.equal((await findWaitlistDemand(context(), app as never)).length, 1);
    availability = [new Date("2026-06-16T14:00:00Z")];
    assert.equal((await findWaitlistDemand(context(), app as never)).length, 0);
    assert.equal(
      (
        await findWaitlistDemand(context(), {
          ...app,
          status: "disconnected",
        } as never)
      ).length,
      0,
    );
  });

  it("finds waitlist matches and excludes already offered or occupied starts", async () => {
    apps = [
      row({ _id: "waitlist-app", name: "waitlist", status: "connected" }),
    ];

    const start = new Date(+now + 86_400_000);
    data.appointments = [
      row({
        _id: "cancel",
        memberId: "member",
        status: "canceled",
        dateTime: start,
        totalDuration: 60,
      }),
    ];

    data.waitlist = [
      row({
        _id: "entry",
        appId: "waitlist-app",
        memberId: "member",
        customerId: "customer",
        status: "active",
        asSoonAsPossible: true,
        service: { duration: 60 },
      }),
    ];

    availability = [start];
    assert.equal((await detect("waitlist")).length, 1);
    stillFree = false;
    assert.equal((await detect("waitlist")).length, 0);
    stillFree = true;
    data.waitlist[0]!.slotOpenedNotifiedStarts = [start];
    assert.equal((await detect("waitlist")).length, 0);
  });

  it("respects waitlist cooldowns and an existing exclusive offer", async () => {
    const start = new Date(+now + 86_400_000);
    apps = [
      row({ _id: "waitlist-app", name: "waitlist", status: "connected" }),
      row({
        _id: "notifier",
        name: "customer-waitlist-notifications",
        status: "connected",
        data: {
          notifyOnSlotOpened: true,
          cooldownMinutes: 180,
          exclusiveAccessMinutes: 15,
        },
      }),
    ];

    data.appointments = [
      row({
        _id: "cancel",
        memberId: "member",
        status: "canceled",
        dateTime: start,
        totalDuration: 60,
      }),
    ];

    data.waitlist = [
      row({
        _id: "entry",
        appId: "waitlist-app",
        memberId: "member",
        customerId: "customer",
        status: "active",
        asSoonAsPossible: true,
        service: { duration: 60 },
        lastSlotOpenedNotifiedAt: new Date(+now - 5 * 60_000),
      }),
    ];

    availability = [start];
    assert.equal((await detect("waitlist")).length, 0);
    delete data.waitlist[0]!.lastSlotOpenedNotifiedAt;
    assert.ok(
      (await detect("waitlist"))[0]?.actions.some(
        (action) => action.kind === "app",
      ),
    );

    data.waitlist.push({
      ...data.waitlist[0],
      _id: "already-offered",
      customerId: "other",
      lastSlotOpenedNotifiedAt: new Date(+now - 5 * 60_000),
      slotOpenedNotifiedStarts: [start],
    });

    assert.equal((await detect("waitlist")).length, 0);
  });
});
