import assert from "node:assert/strict";
import { test } from "node:test";

test("busy events retains the same get, set, and connection behavior", async () => {
  const BusyEvents = require("./service").default;
  const updates: unknown[] = [];
  const app = new BusyEvents({
    organizationId: "org",
    update: (data: unknown) => updates.push(data),
  });

  const calls: unknown[] = [];
  app.getWeekBusyEvents = async (...args: unknown[]) => {
    calls.push(["get", ...args]);
    return [];
  };

  app.setBusyEvents = async (...args: unknown[]) => {
    calls.push(["set", ...args]);
  };

  const appData = { _id: "app", organizationId: "org" };
  assert.deepEqual(
    await (
      await app.processAdminCall(
        appData,
        ["weeks"],
        new Request("http://localhost?week=10"),
      )
    ).json(),
    [],
  );

  assert.equal(
    await (
      await app.processAdminCall(
        appData,
        ["weeks"],
        new Request("http://localhost", {
          method: "PUT",
          body: JSON.stringify({ week: 10, events: [] }),
        }),
      )
    ).json(),
    null,
  );

  assert.deepEqual(calls, [
    ["get", "app", 10],
    ["set", "app", 10, []],
  ]);

  const status = await (
    await app.processAdminCall(
      appData,
      ["connect"],
      new Request("http://localhost", { method: "POST" }),
    )
  ).json();

  assert.equal(status.status, "connected");
  assert.deepEqual(updates, [status]);
});

test("busy events Avo actions call the same set operation", async () => {
  const BusyEvents = require("./service").default;
  const app = new BusyEvents({
    organizationId: "org",
    update: () => {},
  });

  const calls: unknown[] = [];
  app.setBusyEvents = async (...args: unknown[]) => {
    calls.push(["set", ...args]);
  };

  await app.processAvoAction(
    { _id: "app", organizationId: "org" },
    "set-busy-events",
    { week: 10, events: [] },
  );

  assert.deepEqual(calls, [["set", "app", 10, []]]);
  await assert.rejects(
    app.processAvoAction(
      { _id: "app", organizationId: "org" },
      "unknown-action",
      {},
    ),
  );
});
