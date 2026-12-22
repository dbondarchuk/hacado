import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import CarddavConnectedApp from "./service";

test("CardDAV admin operations dispatch by route and method", async () => {
  const app = new CarddavConnectedApp({
    organizationId: "org",
  } as IConnectedAppProps);

  const appData = { _id: "app", organizationId: "org" } as ConnectedAppData;
  (app as any).getConfiguration = async () => ({ data: { username: "user" } });
  (app as any).resetPassword = async () => ({ password: "test-value" });
  (app as any).installApp = async () => ({ status: "connected" });

  const get = await app.processAdminCall(
    appData,
    ["configuration"],
    new Request("http://localhost"),
  );

  assert.deepEqual(await get?.json(), { data: { username: "user" } });
  const reset = await app.processAdminCall(
    appData,
    ["password"],
    new Request("http://localhost", { method: "POST" }),
  );

  assert.deepEqual(await reset?.json(), { password: "test-value" });
  const install = await app.processAdminCall(
    appData,
    ["install"],
    new Request("http://localhost", { method: "POST" }),
  );

  assert.deepEqual(await install?.json(), { status: "connected" });
  assert.equal(
    await app.processAdminCall(
      appData,
      ["password"],
      new Request("http://localhost"),
    ),
    undefined,
  );
});
