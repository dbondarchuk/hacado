import assert from "node:assert/strict";
import { test } from "node:test";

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
        "designs",
        { limit: 2 },
        "getDesigns",
        [{ limit: 2 }],
      ],
      [`designs/${id}`, {}, "getDesignById", [id]],
      [
        "designs/name-availability",
        { name: "Holiday", id },
        "checkDesignNameUnique",
        ["Holiday", id],
      ],
      [
        "purchases",
        { limit: 3 },
        "getPurchasedGiftCards",
        [{ limit: 3 }],
      ],
      [
        `purchases/${id}`,
        {},
        "getPurchasedGiftCardById",
        [id],
      ],
    ];
    for (const [route, input, name, args] of cases) {
      const response = await app.processAdminCall(
        appData,
        route.split("/"),
        new Request(`http://localhost?${new URLSearchParams(Object.entries(input).map(([key, value]) => [key, String(value)]))}`),
        { memberId: "member" },
      );
      assert.deepEqual(await response.json(), {
        source: name,
      });
      assert.deepEqual(calls.at(-1), [name, args]);
    }
    assert.deepEqual(
      await (
        await app.processAdminCall(
          appData,
          ["settings"],
          new Request("http://localhost"),
          { memberId: "member" },
        )
      ).json(),
      appData.data,
    );
  } finally {
    if (originalCssLoader) load.extensions[".css"] = originalCssLoader;
    else delete load.extensions[".css"];
  }
});
