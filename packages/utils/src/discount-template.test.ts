import type { Discount } from "@hacado/types/booking";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  discountTemplateArguments,
  discountVersion,
  isDiscountActive,
} from "./discount-template";
import { usesTemplateVariable } from "./template-resources";

test("recognizes reusable discount fields and formats the current offer", () => {
  const offer = {
    name: "Return",
    enabled: true,
    type: "percentage",
    value: 10,
    codes: ["RETURN10"],
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    endDate: new Date("2027-06-01T00:00:00Z"),
  } as Discount;

  assert.equal(
    usesTemplateVariable(
      {
        subject: "Use {{discountOffer.code}}",
        content: {},
      },
      "discountOffer",
    ),
    true,
  );

  assert.equal(
    usesTemplateVariable(
      {
        type: "ConditionalContainer",
        data: { props: { condition: "discountOffer.code" } },
      },
      "discountOffer",
    ),
    true,
  );

  assert.equal(usesTemplateVariable("No offer", "discountOffer"), false);
  assert.equal(
    usesTemplateVariable("{{#discount}}{{code}}{{/discount}}", "discountOffer"),
    false,
  );

  assert.equal(
    usesTemplateVariable("{{discount.code}}", "discountOffer"),
    false,
  );

  assert.equal(
    usesTemplateVariable("{{customer.discountOffer.code}}", "discountOffer"),
    false,
  );

  assert.deepEqual(discountTemplateArguments(offer, "en-CA", "CAD", "UTC"), {
    name: "Return",
    code: "RETURN10",
    valueFormatted: "10%",
    expiresAtFormatted: "Jun 1, 2027",
  });

  assert.equal(discountVersion(offer), "2026-01-01T00:00:00.000Z");
  assert.equal(
    isDiscountActive(offer, +new Date("2027-05-01T00:00:00Z")),
    true,
  );

  assert.equal(
    isDiscountActive(offer, +new Date("2027-06-01T00:00:00Z")),
    false,
  );

  assert.equal(isDiscountActive({ ...offer, enabled: false }), false);
});
