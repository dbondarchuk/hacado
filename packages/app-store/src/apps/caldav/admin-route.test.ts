import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import CaldavConnectedApp from "./service";

test("CalDAV calendar discovery accepts untagged data for installed and static apps", async () => {
  const app = new CaldavConnectedApp({
    organizationId: "org",
  } as IConnectedAppProps);

  const appData = {
    _id: "app",
    organizationId: "org",
    data: { serverUrl: "https://old.example" },
  } as ConnectedAppData;

  app.fetchCalendars = async () => ["Personal"];
  const request = () =>
    new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify({
        serverUrl: "https://new.example",
        calendarName: "Personal",
      }),
    });

  const installed = await app.processAdminCall(
    appData,
    ["calendars"],
    request(),
  );

  const standalone = await app.processStaticAdminCall(["calendars"], request());
  assert.deepEqual(await installed?.json(), ["Personal"]);
  assert.deepEqual(await standalone?.json(), ["Personal"]);
  assert.equal(
    await app.getRequiredCriticalGrantForAdminCall(
      appData,
      ["calendars"],
      request(),
    ),
    null,
  );

  const save = new Request("http://localhost", {
    method: "PUT",
    body: JSON.stringify({ serverUrl: "https://new.example" }),
  });

  assert.deepEqual(
    await app.getRequiredCriticalGrantForAdminCall(
      appData,
      ["configuration"],
      save,
    ),
    {
      action: "app-url-change",
      resourceId: "app",
    },
  );
});
