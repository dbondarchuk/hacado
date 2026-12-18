import assert from "node:assert/strict";
import { it } from "node:test";
import { avoInsights } from "./avo-insights";

const message = {
  channel: "email" as const,
  subject: "Edited reminder",
  content: { id: "root", type: "EmailLayout", data: { children: [] } },
};

it("loads private page preview styling for the requested preparation", async (context) => {
  const styling = { fonts: { primary: "Montserrat" }, colors: [] };
  context.mock.method(
    globalThis,
    "fetch",
    async (url: RequestInfo | URL, options?: RequestInit) => {
      assert.equal(url, "/api/avo/insights/preview?id=page%2F1");
      assert.equal(options?.cache, "no-store");
      return Response.json(styling);
    },
  );

  assert.deepEqual(await avoInsights.previewPageStyling("page/1"), styling);
});

it("sends edited email through insight approval with its preparation and revision", async (context) => {
  const requests: Array<{ url: unknown; body: unknown }> = [];
  context.mock.method(
    globalThis,
    "fetch",
    async (url: RequestInfo | URL, options?: RequestInit) => {
      requests.push({ url, body: JSON.parse(String(options?.body)) });
      return Response.json({ execution: { status: "queued" } });
    },
  );

  await avoInsights.sendEmail("preparation", "revision", message);
  assert.deepEqual(requests, [
    {
      url: "/api/avo/insights",
      body: {
        operation: "sendEmail",
        preparationId: "preparation",
        revision: "revision",
        message,
        reviewedDestinations: [],
      },
    },
  ]);
});

for (const status of ["executing", "unknown"]) {
  it(`keeps a ${status} delivery open for reconciliation`, async (context) => {
    context.mock.method(globalThis, "fetch", async () =>
      Response.json({ execution: { status } }),
    );

    await assert.rejects(
      avoInsights.sendEmail("preparation", "revision", message),
      /pending or uncertain/,
    );
  });
}
