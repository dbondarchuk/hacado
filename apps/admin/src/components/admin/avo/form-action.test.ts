import type { AvoContext } from "@hacado/ai-avo/contracts";
import assert from "node:assert/strict";
import test from "node:test";
import { formActionMatches } from "./form-action";

test("service form actions require the original entity and draft", () => {
  const current: AvoContext = {
    route: "/dashboard/catalog/services/new",
    surface: "catalog",
    entityType: "service",
    entityId: null,
    mode: "create",
    summary: { name: "Haircut", price: 30, description: undefined },
  };

  const expected = {
    surface: "catalog",
    entityType: "service",
    entityId: null,
    mode: "create",
    summary: { price: 30, name: "Haircut" },
  };

  assert.equal(formActionMatches(expected, current, "service"), true);
  assert.equal(formActionMatches(expected, current, "package"), false);
  assert.equal(
    formActionMatches(expected, { ...current, entityId: "other" }, "service"),
    false,
  );

  assert.equal(
    formActionMatches(
      expected,
      { ...current, summary: { name: "Haircut", price: 40 } },
      "service",
    ),
    false,
  );
});

test("appointment actions reject changes to the original note", () => {
  const current: AvoContext = {
    route: "/dashboard/appointments/new",
    surface: "appointment",
    entityType: "appointment",
    entityId: null,
    mode: "create",
    summary: { note: "Call first" },
  };

  const expected = { ...current, summary: { note: "Call first" } };

  assert.equal(formActionMatches(expected, current, "appointment"), true);
  assert.equal(
    formActionMatches(
      expected,
      { ...current, summary: { note: "Changed" } },
      "appointment",
    ),
    false,
  );
});
