import assert from "node:assert/strict";
import { test } from "node:test";
import { JobRegistry } from "./jobs";

test("registry validates envelopes and dispatches known jobs", async () => {
  const registry = new JobRegistry();
  registry.register("example", {
    validate(value: unknown) {
      if (typeof value !== "string") throw new Error("Invalid payload");

      return value;
    },
    async execute(_context, value) {
      return value.toUpperCase();
    },
  });

  const item = registry.get({
    type: "example",
    organizationId: "507f1f77bcf86cd799439011",
    payload: "ok",
  });

  assert.equal(
    await item.job.execute(
      {
        signal: new AbortController().signal,
        organizationId: "507f1f77bcf86cd799439011",
        redis: {} as never,
        cancelled: async () => false,
        progress: async () => {},
        screenshotProgress: async () => {},
      },
      item.payload,
    ),
    "OK",
  );

  assert.throws(() =>
    registry.get({ type: "example", organizationId: "invalid", payload: "ok" }),
  );

  assert.throws(() =>
    registry.get({
      type: "example",
      organizationId: "507f1f77bcf86cd799439011",
      payload: 1,
    }),
  );

  assert.throws(() =>
    registry.get({
      type: "unknown",
      organizationId: "507f1f77bcf86cd799439011",
      payload: "ok",
    }),
  );
});
