import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import IcsConnectedApp from "./service";

test("ICS configuration requires a critical grant only for a changed URL", async () => {
  const app = new IcsConnectedApp({
    organizationId: "org",
  } as IConnectedAppProps);

  const data = {
    _id: "app",
    data: { link: "https://example.com/old" },
  } as ConnectedAppData;

  const request = (link: string, method = "PUT") =>
    new Request("http://localhost", { method, body: JSON.stringify({ link }) });

  assert.deepEqual(
    await app.getRequiredCriticalGrantForAdminCall(
      data,
      ["configuration"],
      request("https://example.com/new"),
    ),
    { action: "app-url-change", resourceId: "app" },
  );

  assert.equal(
    await app.getRequiredCriticalGrantForAdminCall(
      data,
      ["configuration"],
      request("https://example.com/old"),
    ),
    null,
  );

  assert.equal(
    await app.getRequiredCriticalGrantForAdminCall(
      data,
      ["other"],
      request("https://example.com/new"),
    ),
    null,
  );

  assert.equal(
    await app.getRequiredCriticalGrantForAdminCall(
      data,
      ["configuration"],
      request("https://example.com/new", "POST"),
    ),
    null,
  );
});
