import assert from "node:assert/strict";
import { test } from "node:test";
import { appStatusUpdateSchema } from "./app-status-schema";

test("app status accepts only a valid status and status text", () => {
  assert.equal(
    appStatusUpdateSchema.safeParse({ status: "connected", statusText: "ok" })
      .success,
    true,
  );

  assert.equal(
    appStatusUpdateSchema.safeParse({
      status: "failed",
      statusText: { key: "failure", args: { reason: "x" } },
    }).success,
    true,
  );

  assert.equal(
    appStatusUpdateSchema.safeParse({ status: "invalid", statusText: "ok" })
      .success,
    false,
  );

  assert.equal(
    appStatusUpdateSchema.safeParse({ status: "connected" }).success,
    false,
  );
});

test("app status rejects configuration, credentials and ownership fields", () => {
  for (const field of ["data", "token", "memberId", "organizationId"]) {
    assert.equal(
      appStatusUpdateSchema.safeParse({
        status: "connected",
        statusText: "ok",
        [field]: {},
      }).success,
      false,
      field,
    );
  }
});
