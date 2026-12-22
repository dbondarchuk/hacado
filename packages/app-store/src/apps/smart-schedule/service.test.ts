import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import SmartScheduleConnectedApp from "./service";

const appData = { _id: "app", organizationId: "org" } as ConnectedAppData;

test("Smart Schedule validates configuration before saving it", async () => {
  const updates: unknown[] = [];
  const app = new SmartScheduleConnectedApp({
    organizationId: "org",
    update: (value: unknown) => updates.push(value),
  } as unknown as IConnectedAppProps);

  await assert.rejects(
    app.processAdminCall(
      appData,
      ["configuration"],
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({ maximizeForOption: 42 }),
      }),
    ),
    (error: any) =>
      error.status === 400 &&
      error.code === "invalid_smart_schedule_configuration",
  );

  assert.deepEqual(updates, []);

  const response = await app.processAdminCall(
    appData,
    ["configuration"],
    new Request("http://localhost", {
      method: "PUT",
      body: JSON.stringify({ preferBackToBack: true }),
    }),
  );

  const status = await response!.json();
  assert.equal(status.status, "connected");
  assert.deepEqual(updates, [{ data: { preferBackToBack: true }, ...status }]);
});
