import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { requestActionSchema } from "../../../packages/app-store/src/apps/gift-card-studio/models/app";

const document = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../public/openapi/gift-card-studio/schema.json"),
    "utf8",
  ),
);

test("Gift Card Studio actions retain their request and response contracts", () => {
  const actions = document["x-hacado-actions"] as Array<{
    name: string;
    request: string;
    response: string;
  }>;
  assert.equal(actions.length, 20);
  for (const action of actions) {
    const request = document.components.schemas[action.request];
    assert.equal(request.properties.type.const, action.name);
    assert.ok(request.required.includes("type"));
    assert.ok(document.components.schemas[action.response]);
  }
  assert.ok(
    requestActionSchema.safeParse({
      type: "gift-card-studio-get-designs",
      query: {},
    }).success,
  );
  assert.ok(
    requestActionSchema.safeParse({ type: "gift-card-studio-get-settings" })
      .success,
  );
  assert.equal(
    actions.find(
      (action) => action.name === "gift-card-studio-regenerate-assets",
    )?.response,
    "null",
  );
  assert.equal(
    actions.find((action) => action.name === "gift-card-ai-generate")?.response,
    "GiftCardAiRunResult",
  );
  assert.ok(
    document.paths["/api/apps/{id}/process"].post.responses["200"].content[
      "application/json"
    ].schema.anyOf,
  );
});

test("Gift Card Studio schema references resolve", () => {
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      if (
        key === "$ref" &&
        typeof child === "string" &&
        child.startsWith("#/")
      ) {
        const target = child
          .slice(2)
          .split("/")
          .reduce(
            (current: any, part) =>
              current?.[part.replace(/~1/g, "/").replace(/~0/g, "~")],
            document,
          );
        assert.ok(target, `Unresolved reference: ${child}`);
      }
      visit(child);
    }
  };
  visit(document);
});

test("Gift Card Studio read actions still delegate to the repository", async () => {
  const load = require;
  const originalCssLoader = load.extensions[".css"];
  load.extensions[".css"] = () => {};
  try {
    const { GiftCardStudioConnectedApp } = load(
      "../../../packages/app-store/src/apps/gift-card-studio/service/service",
    );
    const app = new GiftCardStudioConnectedApp({ organizationId: "org" });
    const calls: Array<[string, unknown[]]> = [];
    const repo = Object.fromEntries(
      [
        "getDesigns",
        "getDesignById",
        "checkDesignNameUnique",
        "getPurchasedGiftCards",
        "getPurchasedGiftCardById",
      ].map((name) => [
        name,
        async (...args: unknown[]) => {
          calls.push([name, args]);
          return { source: name };
        },
      ]),
    );
    app.getRepositoryService = () => repo;
    const appData = {
      _id: "507f1f77bcf86cd799439011",
      organizationId: "org",
      data: { minAmount: 10 },
    };
    const id = "507f1f77bcf86cd799439012";
    const cases: Array<[string, Record<string, unknown>, string, unknown[]]> = [
      [
        "gift-card-studio-get-designs",
        { query: { limit: 2 } },
        "getDesigns",
        [{ limit: 2 }],
      ],
      ["gift-card-studio-get-design-by-id", { id }, "getDesignById", [id]],
      [
        "gift-card-studio-check-design-name-unique",
        { name: "Holiday", id },
        "checkDesignNameUnique",
        ["Holiday", id],
      ],
      [
        "gift-card-studio-get-purchased-gift-cards",
        { query: { limit: 3 } },
        "getPurchasedGiftCards",
        [{ limit: 3 }],
      ],
      [
        "gift-card-studio-get-purchased-gift-card-by-id",
        { id },
        "getPurchasedGiftCardById",
        [id],
      ],
    ];
    for (const [type, input, name, args] of cases) {
      assert.deepEqual(await app.processRequest(appData, { type, ...input }), {
        source: name,
      });
      assert.deepEqual(calls.at(-1), [name, args]);
    }
    assert.deepEqual(
      await app.processRequest(appData, {
        type: "gift-card-studio-get-settings",
      }),
      appData.data,
    );
  } finally {
    if (originalCssLoader) load.extensions[".css"] = originalCssLoader;
    else delete load.extensions[".css"];
  }
});
