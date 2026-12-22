import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import type { SessionUser } from "@hacado/types/users";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { WaitlistConnectedApp as WaitlistConnectedAppType } from "./service";

test("waitlist routes preserve action permissions and parse date ranges", async () => {
  const originalCssLoader = require.extensions[".css"];
  require.extensions[".css"] = () => {};
  let WaitlistConnectedApp: typeof WaitlistConnectedAppType;
  try {
    ({ WaitlistConnectedApp } = require("./service"));
  } finally {
    if (originalCssLoader) require.extensions[".css"] = originalCssLoader;
    else delete require.extensions[".css"];
  }

  const app = new WaitlistConnectedApp({
    organizationId: "org",
  } as IConnectedAppProps);

  const appData = { _id: "app", organizationId: "org" } as ConnectedAppData;
  const user = { memberId: "member" } as SessionUser;
  let received: any;
  (app as any).processGetWaitlistEntriesRequest = async (
    _app: unknown,
    data: unknown,
  ) => {
    received = data;
    return { items: [], total: 0 };
  };

  assert.deepEqual(
    app.getRequiredPermissionForAdminCall(
      appData,
      ["entries"],
      new Request("http://localhost"),
    ),
    { resource: "appointment", action: "read" },
  );

  assert.deepEqual(
    app.getRequiredPermissionForAdminCall(
      appData,
      ["entries"],
      new Request("http://localhost", { method: "POST" }),
    ),
    { resource: "appointment", action: "create" },
  );

  assert.deepEqual(
    app.getRequiredPermissionForAdminCall(
      appData,
      ["entries", "dismissals"],
      new Request("http://localhost", { method: "POST" }),
    ),
    { resource: "appointment", action: "update" },
  );

  assert.deepEqual(
    app.getRequiredPermissionForAdminCall(
      appData,
      ["configuration"],
      new Request("http://localhost", { method: "PUT" }),
    ),
    { resource: "settings", action: "update" },
  );

  const response = await app.processAdminCall(
    appData,
    ["entries"],
    new Request(
      `http://localhost?${new URLSearchParams({ range: JSON.stringify({ start: "2026-01-01T00:00:00.000Z" }) })}`,
    ),
    user,
  );

  assert.equal(response?.status, 200);
  assert.ok(received.query.range.start instanceof Date);
});
