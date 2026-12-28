import assert from "node:assert/strict";
import { test } from "node:test";
import { planInsightMaterialReferences } from "./material-selection";

test("plans standalone materials and carries selected resources into email preparation", () => {
  const providers = [
    {
      asset: "discount" as const,
      provider: "core:discount",
      resourceId: "offer",
    },
    {
      asset: "app:loyalty:card" as const,
      provider: "app:loyalty",
      resourceId: "card",
    },
  ];

  assert.deepEqual(
    planInsightMaterialReferences(providers, ["discount"], ["discount"])
      .references,
    [{ provider: "core:discount", asset: "discount", resourceId: "offer" }],
  );

  assert.equal(
    planInsightMaterialReferences(
      providers,
      ["email"],
      ["discount", "app:loyalty:card", "email"],
    ).references.length,
    2,
  );

  assert.equal(
    planInsightMaterialReferences(providers, ["email"], ["email"]).references
      .length,
    0,
  );

  assert.equal(
    planInsightMaterialReferences(
      providers,
      ["discount"],
      ["discount"],
      undefined,
      "discount",
    ).missing?.provider,
    "core:discount",
  );

  assert.equal(
    planInsightMaterialReferences(providers, ["discount"], ["discount"], {
      provider: "core:discount",
      asset: "discount",
      resourceId: "new",
    }).references[0]?.resourceId,
    "new",
  );
});
