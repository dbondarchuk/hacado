import { DateTime } from "luxon";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  buildDiscountSuggestion,
  parseDiscountSuggestion,
} from "./discount-suggestion";

const now = DateTime.fromISO("2026-06-01T10:00:00", {
  zone: "America/Toronto",
});

test("applies reviewable defaults and a generated code when the brief omits terms", () => {
  const draft = buildDiscountSuggestion(
    parseDiscountSuggestion("{}"),
    "WELCOME123",
    now,
  );

  assert.equal(draft.value, 10);
  assert.equal(draft.type, "percentage");
  assert.deepEqual(draft.codes, ["WELCOME123"]);
  assert.equal(draft.maxUsagePerCustomer, 1);
  assert.equal(
    DateTime.fromJSDate(draft.endDate!, { zone: now.zone }).toISODate(),
    "2026-07-01",
  );
});

test("preserves explicit offer terms and rejects invalid suggestions", () => {
  const proposal = parseDiscountSuggestion(
    '```json\n{"name":"Come back","type":"amount","value":25,"code":"HELLO25","noExpiry":true,"unlimitedPerCustomer":true}\n```',
  );

  const draft = buildDiscountSuggestion(proposal, proposal.code!, now);
  assert.equal(draft.value, 25);
  assert.equal(draft.type, "amount");
  assert.equal(draft.endDate, undefined);
  assert.equal(draft.maxUsagePerCustomer, undefined);
  assert.throws(() =>
    buildDiscountSuggestion(
      parseDiscountSuggestion('{"value":150,"type":"percentage"}'),
      "TEST123",
      now,
    ),
  );

  assert.throws(() => parseDiscountSuggestion("not json"));
});
