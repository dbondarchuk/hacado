import { strict as assert } from "node:assert";
import { test } from "node:test";
import { sessionCanUseFeature } from "./subscription-plan-access";

test("discount access permits organizations with no plan", () => {
  assert.equal(
    sessionCanUseFeature(
      { user: { subscriptionPlanTier: "free" } },
      "discounts",
    ),
    false,
  );

  assert.equal(
    sessionCanUseFeature({ user: { subscriptionPlanTier: null } }, "discounts"),
    true,
  );

  assert.equal(
    sessionCanUseFeature(
      { user: { subscriptionPlanTier: null, feesExempt: true } },
      "discounts",
    ),
    true,
  );

  assert.equal(
    sessionCanUseFeature(
      { user: { subscriptionPlanTier: "solo" } },
      "discounts",
    ),
    true,
  );
});
