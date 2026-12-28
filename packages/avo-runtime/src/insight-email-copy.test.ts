import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  containsLiteralTemplateValue,
  insightEmailCopy,
} from "./insight-email-copy";

test("discount literal checks ignore styles and amounts embedded in larger numbers", () => {
  const copy = insightEmailCopy({
    type: "Text",
    id: "test",
    data: {
      style: { width: "25%" },
      props: {
        value: [
          {
            text: "Save {{discountOffer.valueFormatted}} with {{discountOffer.code}}",
          },
        ],
      },
    },
  });

  assert.equal(containsLiteralTemplateValue(copy, "5%"), false);
  assert.equal(containsLiteralTemplateValue("Save 25%", "5%"), false);
  assert.equal(containsLiteralTemplateValue("Save 5%", "5%"), true);
  assert.equal(containsLiteralTemplateValue("Save $10.00", "$10.00"), true);
});
