import assert from "node:assert/strict";
import { test } from "node:test";
import type { LayoutTemplateDefinition } from "../../../documents/types";
import { applyLayoutContent } from "./layout-application";

test("applying a layout records the optional theme with the content", () => {
  const previous = {
    type: "PageLayout",
    id: "root",
    data: {
      children: [],
      templateStyling: { fonts: { primary: "Old" } },
      fullWidth: true,
    },
  };

  const children = [{ id: "new", type: "Heading", data: {} }];
  const template = {
    suggestedStyles: { fonts: { primary: "Montserrat" } },
  } as LayoutTemplateDefinition;

  const themed = applyLayoutContent(previous, children, template, true, true);
  assert.equal(themed.data.templateStyling.fonts.primary, "Montserrat");
  assert.equal(themed.data.templateStylingIncludesChrome, true);
  assert.equal(themed.data.children, children);
  assert.equal(themed.data.fullWidth, true);
  const business = applyLayoutContent(themed, children, template, false, true);
  assert.equal(business.data.templateStyling, undefined);
  assert.equal(business.data.templateStylingIncludesChrome, undefined);
  assert.equal(previous.data.templateStyling.fonts.primary, "Old");
});
