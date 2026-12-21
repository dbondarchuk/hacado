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
    await app.processRequest(appData, {
      type: "get-weekly-busy-events",
      week: 10,
    }),
    [],
  );

  assert.equal(
    await app.processRequest(appData, {
      type: "set-busy-events",
      week: 10,
      events: [],
    }),
    undefined,
  );

  assert.deepEqual(calls, [
    ["get", "app", 10],
    ["set", "app", 10, []],
  ]);

  const status = await app.processRequest(appData, { type: "default" });
  assert.equal(status.status, "connected");
  assert.deepEqual(updates, [status]);
});
