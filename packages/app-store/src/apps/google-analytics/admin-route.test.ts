import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import GoogleAnalyticsConnectedApp from "./service";

test("Google Analytics admin routes return the selected stream and validate updates", async () => {
  const app = new GoogleAnalyticsConnectedApp({
    organizationId: "org",
  } as IConnectedAppProps);

  const appData = {
    _id: "app",
    organizationId: "org",
    data: {
      propertyId: "p",
      propertyName: "Property",
      streamId: "s",
      streamName: "Stream",
      measurementId: "m",
    },
  } as ConnectedAppData;

  const response = await app.processAdminCall(
    appData,
    ["stream"],
    new Request("http://localhost"),
  );

  assert.deepEqual(await response?.json(), appData.data);
  await assert.rejects(
    app.processAdminCall(
      appData,
      ["stream"],
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({ stream: { propertyId: "" } }),
      }),
    ),
    (error: any) => error.status === 400,
  );
});
