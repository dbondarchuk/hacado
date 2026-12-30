import assert from "node:assert/strict";
import { test } from "node:test";
import {
  callAdminApp,
  callAdminAppStream,
  callStaticAdminApp,
} from "./admin/api/apps";
import { callAppApi } from "./client/api/apps";

test("app SDK calls use the admin and public route namespaces", async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    if (new Headers(init?.headers).get("Accept") === "text/event-stream") {
      return new Response('event: done\ndata: {"data":true}\n\n');
    }

    return Response.json(true);
  };

  try {
    await callStaticAdminApp("app-name", "calendars", {
      data: { host: "example" },
    });

    await callAdminApp("app-id", "connect");
    await callAdminApp("app-id", "posts", {
      method: "GET",
      query: { limit: 10, sort: [{ id: "title", desc: false }] },
    });

    await callAdminApp("app-id", "categories", {
      method: "GET",
      cache: "default",
    });

    await callAdminAppStream(
      "app-id",
      "ai/generate",
      { prompt: "test" },
      { requestId: "req" },
    );

    await callAppApi({
      appId: "app-id",
      path: "resource/123",
      method: "PATCH",
      body: {},
    });

    assert.deepEqual(
      calls.map(({ url, init }) => [url, init?.method]),
      [
        ["/api/apps/static/app-name/admin/calendars", "POST"],
        ["/api/apps/app-id/admin/connect", "POST"],
        [
          "/api/apps/app-id/admin/posts?limit=10&sort=%5B%7B%22id%22%3A%22title%22%2C%22desc%22%3Afalse%7D%5D",
          "GET",
        ],
        ["/api/apps/app-id/admin/categories", "GET"],
        ["/api/apps/app-id/admin/ai/generate", "POST"],
        ["/api/apps/app-id/resource/123", "PATCH"],
      ],
    );

    assert.equal(calls[2].init?.cache, "no-store");
    assert.equal(calls[3].init?.cache, "default");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
