import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import { InstagramConnectedApp } from "./service";

test("Instagram admin media search dispatches the untagged request", async () => {
  const app = new InstagramConnectedApp({
    organizationId: "org",
    services: { redisClient: {} },
  } as unknown as IConnectedAppProps);

  const appData = { _id: "app", organizationId: "org" } as ConnectedAppData;
  let received: unknown;
  app.listMedia = async (_app, data) => {
    received = data;
    return { items: [] };
  };

  const response = await app.processAdminCall(
    appData,
    ["media"],
    new Request("http://localhost?take=3"),
  );

  assert.deepEqual(await response?.json(), { items: [] });
  assert.equal((received as { take: number }).take, 3);
  assert.equal(
    await app.processAdminCall(
      appData,
      ["media"],
      new Request("http://localhost", { method: "POST" }),
    ),
    undefined,
  );
});
