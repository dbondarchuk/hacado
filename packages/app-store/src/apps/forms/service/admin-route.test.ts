import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import type { SessionUser } from "@hacado/types/users";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { FormsConnectedApp as FormsConnectedAppType } from "./service";

test("customer response access retains its narrower permission on the new route", async () => {
  const originalCssLoader = require.extensions[".css"];
  require.extensions[".css"] = () => {};
  let FormsConnectedApp: typeof FormsConnectedAppType;
  try {
    ({ FormsConnectedApp } = require("./service"));
  } finally {
    if (originalCssLoader) require.extensions[".css"] = originalCssLoader;
    else delete require.extensions[".css"];
  }

  const app = new FormsConnectedApp({
    organizationId: "org",
  } as IConnectedAppProps);

  const appData = { _id: "app", organizationId: "org" } as ConnectedAppData;
  const request = (query: Record<string, string>) =>
    new Request(`http://localhost?${new URLSearchParams(query)}`);

  assert.deepEqual(
    await app.getRequiredPermissionForAdminCall(
      appData,
      ["responses"],
      request({ customerId: "507f1f77bcf86cd799439011" }),
    ),
    { resource: "customer", action: "read" },
  );

  assert.deepEqual(
    await app.getRequiredPermissionForAdminCall(
      appData,
      ["responses"],
      request({}),
    ),
    { resource: "page", action: "update" },
  );

  const user = { memberId: "member" } as SessionUser;
  await assert.rejects(
    app.processAdminCall(
      appData,
      ["forms", "invalid"],
      new Request("http://localhost"),
      user,
    ),
    (error: any) =>
      error.status === 400 && error.code === "invalid_forms_request",
  );
});
