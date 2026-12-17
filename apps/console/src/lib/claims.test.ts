import assert from "node:assert/strict";
import { test } from "node:test";
import { hasRequiredClaim } from "./claims";

test("only the configured claim value authorizes an internal user", () => {
  assert.equal(
    hasRequiredClaim({ groups: ["staff", "marketing"] }, "groups", "staff"),
    true,
  );

  assert.equal(hasRequiredClaim({ role: "staff" }, "role", "staff"), true);
  assert.equal(
    hasRequiredClaim({ groups: ["customer"] }, "groups", "staff"),
    false,
  );

  assert.equal(hasRequiredClaim({}, "groups", "staff"), false);
  assert.equal(hasRequiredClaim({ groups: "staff" }, "", "staff"), false);
});
