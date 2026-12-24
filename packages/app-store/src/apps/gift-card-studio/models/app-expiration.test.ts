import assert from "node:assert/strict";
import { test } from "node:test";
import { updateSettingsActionSchema } from "./app";

test("studio expiration can be set or cleared", () => {
  assert.equal(
    updateSettingsActionSchema.parse({ expirationMonths: 60 }).expirationMonths,
    60,
  );

  assert.equal(
    updateSettingsActionSchema.parse({ expirationMonths: null })
      .expirationMonths,
    null,
  );

  assert.equal(
    updateSettingsActionSchema.safeParse({ expirationMonths: 0 }).success,
    false,
  );

  assert.equal(
    updateSettingsActionSchema.safeParse({ expirationMonths: 121 }).success,
    false,
  );
});
