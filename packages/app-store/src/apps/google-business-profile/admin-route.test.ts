import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import GoogleBusinessProfileConnectedApp from "./service";

test("Google Business Profile admin routes validate location and listing actions", async () => {
  const app = new GoogleBusinessProfileConnectedApp({
    organizationId: "org",
    update: async () => undefined,
  } as unknown as IConnectedAppProps);

  const appData = {
    _id: "app",
    organizationId: "org",
    data: {
      accountName: "accounts/1",
      locationName: "locations/2",
      title: "Studio",
    },
  } as ConnectedAppData;

  const selected = await app.processAdminCall(
    appData,
    ["location"],
    new Request("http://localhost"),
  );

  assert.deepEqual(await (selected as Response).json(), {
    accountName: "accounts/1",
    locationName: "locations/2",
    title: "Studio",
  });

  await assert.rejects(
    app.processAdminCall(
      appData,
      ["location"],
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({ location: { title: "Studio" } }),
      }),
    ),
    (error: any) => error.status === 400,
  );

  await assert.rejects(
    app.processAdminCall(
      appData,
      ["push"],
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ fields: ["name"] }),
      }),
    ),
    (error: any) => error.status === 400,
  );

  await assert.rejects(
    app.processAdminCall(
      appData,
      ["settings"],
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({ autoPushHours: "yes" }),
      }),
    ),
    (error: any) => error.status === 400,
  );

  const performance = await app.processAdminCall(
    {
      ...appData,
      data: { title: "Studio" },
    } as ConnectedAppData,
    ["performance"],
    new Request("http://localhost?days=7"),
  );

  const performanceBody = (await (performance as Response).json()) as {
    available?: boolean;
    reason?: string;
    days?: number;
  };

  assert.equal(performanceBody.available, false);
  assert.equal(performanceBody.reason, "no-location");
  assert.equal(performanceBody.days, 7);

  const photos = await app.processAdminCall(
    {
      ...appData,
      data: { title: "Studio" },
    } as ConnectedAppData,
    ["media"],
    new Request("http://localhost"),
  );

  assert.deepEqual(await (photos as Response).json(), { items: [] });

  await assert.rejects(
    app.processAdminCall(
      appData,
      ["media"],
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ category: "COVER" }),
      }),
    ),
    (error: any) => error.status === 400,
  );

  await assert.rejects(
    app.processAdminCall(
      appData,
      ["posts"],
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ summary: "" }),
      }),
    ),
    (error: any) => error.status === 400,
  );

  await assert.rejects(
    app.processAdminCall(
      appData,
      ["ai", "generate"],
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({}),
      }),
    ),
    (error: any) => error.status === 400,
  );
});

test("Google Business Profile auto-push ignores system-originated events", async () => {
  let updates = 0;
  const app = new GoogleBusinessProfileConnectedApp({
    organizationId: "org",
    update: async () => {
      updates += 1;
    },
  } as unknown as IConnectedAppProps);

  await app.onEvent(
    {
      _id: "app",
      organizationId: "org",
      status: "connected",
      data: {
        locationName: "locations/2",
        autoPushHours: true,
      },
    } as ConnectedAppData,
    {
      id: "evt",
      type: "settings.updated",
      payload: { key: "schedule" },
      organizationId: "org",
      createdAt: new Date(),
      source: { actor: "system" },
    },
  );

  assert.equal(updates, 0);
});
