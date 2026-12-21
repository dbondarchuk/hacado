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
    app.processRequest(appData, { maximizeForOption: 42 } as never),
    (error: any) =>
      error.status === 400 &&
      error.code === "invalid_smart_schedule_configuration",
  );

  assert.deepEqual(updates, []);

  const status = await app.processRequest(appData, { preferBackToBack: true });
  assert.equal(status.status, "connected");
  assert.deepEqual(updates, [{ data: { preferBackToBack: true }, ...status }]);
});
