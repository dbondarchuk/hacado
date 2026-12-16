import assert from "node:assert/strict";
import { it } from "node:test";
import { avoInsights } from "./avo-insights";

const message = {
  channel: "email" as const,
  subject: "Edited reminder",
  content: { id: "root", type: "EmailLayout", data: { children: [] } },
};

it("sends edited email through insight approval with its preparation and revision", async (context) => {
  const requests: Array<{ url: unknown; body: unknown }> = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    return Response.json({ execution: { status: "queued" } });
  });

  await avoInsights.sendEmail("preparation", "revision", message);
  assert.deepEqual(requests, [
    {
      url: "/api/avo/insights",
      body: {
        operation: "sendEmail",
        preparationId: "preparation",
        revision: "revision",
        message,
      },
    },
  ]);
});

for (const status of ["executing", "unknown"])
  it(`keeps a ${status} delivery open for reconciliation`, async (context) => {
    context.mock.method(globalThis, "fetch", async () =>
      Response.json({ execution: { status } }),
    );

    await assert.rejects(
      avoInsights.sendEmail("preparation", "revision", message),
      /pending or uncertain/,
    );
  });
