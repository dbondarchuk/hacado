import { richTextValueSchema } from "@hacado/rte-inline/schema";
import assert from "node:assert/strict";
import test from "node:test";
import { AccordionItemPropsDefaults } from "../blocks/accordion-item/defaults";
import { PopupPropsDefaults } from "../blocks/popup/defaults";
import { StickyBannerPropsDefaults } from "../blocks/sticky-banner/defaults";
import { TextPropsSchema } from "../blocks/text/schema";
test("page block defaults author rich text values", () => {
  let checked = 0;

  function visit(value: unknown) {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== "object") return;

    const item = value as Record<string, any>;
    if (item.type === "Text" && item.data) {
      const parsed = richTextValueSchema.safeParse(item.data.props?.value);
      assert.ok(
        parsed.success,
        `Text block ${item.id}: ${JSON.stringify(parsed.error?.issues)}`,
      );

      checked++;
    }

    Object.values(item).forEach(visit);
  }

  visit([
    AccordionItemPropsDefaults(),
    PopupPropsDefaults(),
    StickyBannerPropsDefaults(),
  ]);

  assert.equal(checked, 3);
});

test("page Text accepts current rich text and rejects Plate values", () => {
  const block = (value: unknown) => ({ props: { value }, style: {} });
  assert.equal(
    TextPropsSchema.safeParse(
      block([{ type: "paragraph", content: [{ text: "Hello" }] }]),
    ).success,
    true,
  );

  assert.equal(
    TextPropsSchema.safeParse(
      block([{ type: "p", children: [{ text: "Hello" }] }]),
    ).success,
    false,
  );
});
