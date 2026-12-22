import assert from "node:assert/strict";
import { test } from "node:test";

test("weekly schedule actions delegate to their existing operations", async () => {
  const WeeklySchedule = require("./service").default;
  const app = new WeeklySchedule({ organizationId: "org", update: () => {} });
  const calls: unknown[] = [];
  for (const name of [
    "getWeekSchedule",
    "setSchedules",
    "removeSchedule",
    "removeAllSchedules",
    "setCompanyHolidays",
    "repeatSchedule",
    "removeRecurringSchedule",
  ]) {
    app[name] = async (...args: unknown[]) => {
      calls.push([name, ...args]);
      return name === "getWeekSchedule" ? { schedule: [] } : undefined;
    };
  }

  const appData = { _id: "app", organizationId: "org" };
  const source = {
    actor: "member",
    actorId: "member",
    apiKey: { id: "key", name: "Integration", preview: "hac_" },
  };

  const cases: Array<[Record<string, unknown>, unknown[]]> = [
    [
      { type: "get-weekly-schedule", week: 10 },
      ["getWeekSchedule", "app", 10, undefined],
    ],
    [
      { type: "set-schedules", schedules: {} },
      ["setSchedules", "app", {}, undefined, undefined, source],
    ],
    [
      { type: "remove-schedule", week: 10 },
      ["removeSchedule", "app", 10, undefined, source],
    ],
    [
      { type: "remove-all-schedules", week: 10 },
      ["removeAllSchedules", "app", 10, undefined, source],
    ],
    [
      { type: "set-company-holidays", week: 10, holidays: [1] },
      ["setCompanyHolidays", "app", 10, [1], source],
    ],
    [
      { type: "repeat-schedule", week: 10, interval: 2, maxWeek: 12 },
      ["repeatSchedule", "app", 10, 2, 12, undefined, undefined, source],
    ],
    [
      { type: "remove-recurring-schedule", exceptionId: "example" },
      ["removeRecurringSchedule", "app", "example", undefined, source],
    ],
  ];

  for (const [input, expected] of cases) {
    const routes: Record<string, [string, string]> = {
      "get-weekly-schedule": ["weeks", "GET"],
      "set-schedules": ["schedules", "PUT"],
      "remove-schedule": [`weeks/${input.week}`, "DELETE"],
      "remove-all-schedules": [`weeks/${input.week}/future`, "DELETE"],
      "set-company-holidays": [`weeks/${input.week}/holidays`, "PUT"],
      "repeat-schedule": ["recurrences", "POST"],
      "remove-recurring-schedule": [
        `recurrences/${input.exceptionId}`,
        "DELETE",
      ],
    };

    const { type, ...body } = input;
    const [route, method] = routes[type as string];
    await app.processAdminCall(
      appData,
      route.split("/"),
      new Request(
        method === "GET" || method === "DELETE"
          ? `http://localhost?${new URLSearchParams(
              Object.entries(body)
                .filter(
                  ([key]) =>
                    (key === "week" && method === "GET") || key === "memberId",
                )
                .map(([key, value]) => [key, String(value)]),
            )}`
          : "http://localhost",
        {
          method,
          ...(method === "GET" || method === "DELETE"
            ? {}
            : { body: JSON.stringify(body) }),
        },
      ),
      undefined,
      source,
    );

    assert.deepEqual(calls.at(-1), expected);
  }
});

test("weekly schedule changes retain the initiating API token", async () => {
  const WeeklySchedule = require("./service").default;
  let emitted: unknown[] = [];
  const app = new WeeklySchedule({
    organizationId: "org",
    services: {
      eventService: {
        emit: async (...args: unknown[]) => {
          emitted = args;
        },
      },
    },
  });

  const source = {
    actor: "member",
    actorId: "member",
    apiKey: { id: "key", name: "Integration", preview: "hac_" },
  };

  await app.emitScheduleChanged(undefined, source);
  assert.deepEqual(emitted[2], source);
  await app.emitScheduleChanged();
  assert.deepEqual(emitted[2], { actor: "system" });
});
