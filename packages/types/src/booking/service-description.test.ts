import assert from "node:assert/strict";
import { test } from "node:test";
import { appointmentAddonSchema, appointmentOptionSchema } from "./service";

const service = {
  name: "Haircut",
  durationType: "fixed",
  duration: 30,
  isAutoConfirm: "inherit",
  isOnline: false,
};

const addon = { name: "Beard trim" };

for (const [name, schema, input] of [
  ["service", appointmentOptionSchema, service],
  ["add-on", appointmentAddonSchema, addon],
] as const) {
  test(`${name} descriptions may be omitted or cleared`, () => {
    const omitted = schema.safeParse(input);
    assert.equal(omitted.success, true);
    const cleared = schema.safeParse({ ...input, description: "" });
    assert.equal(cleared.success, true);
    if (cleared.success) assert.equal(cleared.data.description, undefined);
  });

  test(`${name} descriptions retain their length limits when supplied`, () => {
    assert.equal(
      schema.safeParse({ ...input, description: "A" }).success,
      false,
    );

    assert.equal(
      schema.safeParse({ ...input, description: "OK" }).success,
      true,
    );

    assert.equal(
      schema.safeParse({ ...input, description: "a".repeat(1025) }).success,
      false,
    );
  });
}
