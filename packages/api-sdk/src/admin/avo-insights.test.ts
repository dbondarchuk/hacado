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
        reviewedBindings: [],
      },
    },
  ]);
});

it("passes generic material references when using a saved email template", async (context) => {
  const reference = {
    provider: "core:discount",
    asset: "discount",
    resourceId: "discount-id",
  };

  let body: any;
  context.mock.method(
    globalThis,
    "fetch",
    async (_url: RequestInfo | URL, options?: RequestInit) => {
      body = JSON.parse(String(options?.body));
      return Response.json({});
    },
  );

  await avoInsights.useEmailTemplate("insight", "revision", "template", [
    reference,
  ]);

  assert.deepEqual(body.materialReferences, [reference]);
  assert.equal("discountId" in body, false);
});

it("passes selected material references separately from the email brief", async (context) => {
  const reference = {
    provider: "core:discount",
    asset: "discount",
    resourceId: "offer",
  };

  let body: any;
  context.mock.method(
    globalThis,
    "fetch",
    async (_url: RequestInfo | URL, options?: RequestInit) => {
      body = JSON.parse(String(options?.body));
      return Response.json({ preparations: [] });
    },
  );

  await avoInsights.prepare(
    "insight",
    "revision",
    ["email"],
    "Welcome back",
    true,
    false,
    [reference],
    ["discount", "email"],
  );

  assert.equal(body.brief, "Welcome back");
  assert.deepEqual(body.materialReferences, [reference]);
  assert.deepEqual(body.selectionAssets, ["discount", "email"]);
});

it("selects an insight material through the generic resource reference", async (context) => {
  const reference = {
    provider: "core:loyalty",
    asset: "loyalty",
    resourceId: "one",
  };

  let body: any;
  context.mock.method(
    globalThis,
    "fetch",
    async (_url: RequestInfo | URL, options?: RequestInit) => {
      body = JSON.parse(String(options?.body));
      return Response.json({});
    },
  );

  await avoInsights.selectMaterial("insight", "revision", reference, "brief", [
    "email",
  ]);

  assert.equal(body.operation, "selectMaterial");
  assert.deepEqual(body.reference, reference);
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
