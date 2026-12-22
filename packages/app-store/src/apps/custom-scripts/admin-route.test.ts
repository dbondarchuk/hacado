import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import { CustomScriptsConnectedApp } from "./service";

test("custom scripts configuration checks the critical grant and accepts an untagged body", async () => {
  const updates: unknown[] = [];
  const app = new CustomScriptsConnectedApp({
    organizationId: "org",
    update: async (value: unknown) => {
      updates.push(value);
    },
  } as unknown as IConnectedAppProps);

  const appData = { _id: "app", organizationId: "org" } as ConnectedAppData;
  const request = () =>
    new Request("http://localhost", {
      method: "PUT",
      body: JSON.stringify({ scripts: [] }),
    });

  assert.deepEqual(app.getRequiredPermissionForAdminCall(), {
    resource: "settings",
    action: "update",
  });

  assert.deepEqual(
    app.getRequiredCriticalGrantForAdminCall(
      appData,
      ["configuration"],
      request(),
    ),
    {
      action: "app-url-change",
      resourceId: "app",
    },
  );

  assert.equal(
    app.getRequiredCriticalGrantForAdminCall(appData, ["other"], request()),
    null,
  );

  const response = await app.processAdminCall(
    appData,
    ["configuration"],
    request(),
  );

  assert.equal(response?.status, 200);
  assert.equal((await response!.json()).status, "connected");
  assert.deepEqual((updates[0] as { data: unknown }).data, { scripts: [] });
});
