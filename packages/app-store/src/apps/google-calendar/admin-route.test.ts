import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import GoogleCalendarConnectedApp from "./service";

test("Google Calendar reads and updates the selected calendar through admin routes", async () => {
  const updates: any[] = [];
  const app = new GoogleCalendarConnectedApp({
    organizationId: "org",
    update: async (data: unknown) => {
      updates.push(data);
    },
  } as unknown as IConnectedAppProps);

  const appData = {
    _id: "app",
    organizationId: "org",
    data: { calendar: { id: "old", name: "Old" } },
  } as ConnectedAppData;

  const read = await app.processAdminCall(
    appData,
    ["calendar"],
    new Request("http://localhost"),
  );

  assert.equal(await read?.json(), "old");
  const write = await app.processAdminCall(
    appData,
    ["calendar"],
    new Request("http://localhost", {
      method: "PUT",
      body: JSON.stringify({ calendar: { id: "new", name: "New" } }),
    }),
  );

  assert.equal(await write?.json(), null);
  assert.deepEqual(updates[0].data.calendar, { id: "new", name: "New" });
  await assert.rejects(
    app.processAdminCall(
      appData,
      ["calendar"],
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({ calendar: { id: "", name: "Invalid" } }),
      }),
    ),
    (error: any) => error.status === 400,
  );
});
