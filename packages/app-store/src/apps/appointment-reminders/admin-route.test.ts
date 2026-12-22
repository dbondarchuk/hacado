import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import type AppointmentRemindersConnectedAppType from "./service";

test("reminder setup and name checks use untagged admin requests", async () => {
  const updates: unknown[] = [];
  const originalCssLoader = require.extensions[".css"];
  require.extensions[".css"] = () => {};
  let AppointmentRemindersConnectedApp: typeof AppointmentRemindersConnectedAppType;
  try {
    AppointmentRemindersConnectedApp = require("./service").default;
  } finally {
    if (originalCssLoader) require.extensions[".css"] = originalCssLoader;
    else delete require.extensions[".css"];
  }

  const app = new AppointmentRemindersConnectedApp({
    organizationId: "org",
    update: async (value: unknown) => {
      updates.push(value);
    },
  } as unknown as IConnectedAppProps);

  const appData = {
    _id: "app",
    organizationId: "org",
    data: {},
  } as ConnectedAppData;

  (app as any).repository.checkUniqueName = async (id: string, name: string) =>
    id === "app" && name === "Reminder";

  const request = (body: unknown, method = "POST") =>
    new Request("http://localhost", {
      method,
      body: JSON.stringify(body),
    });

  const unique = await app.processAdminCall(
    appData,
    ["reminders", "name-availability"],
    new Request("http://localhost?name=Reminder"),
  );

  assert.equal(await (unique as Response).json(), true);
  const read = await app.processAdminCall(
    appData,
    ["configuration"],
    new Request("http://localhost"),
  );

  assert.deepEqual(await (read as Response).json(), {});
  assert.deepEqual(updates, []);
  const save = await app.processAdminCall(
    appData,
    ["configuration"],
    request({}, "PUT"),
  );

  assert.equal(await (save as Response).json(), null);
  assert.deepEqual(updates, [{ data: {} }]);
});
