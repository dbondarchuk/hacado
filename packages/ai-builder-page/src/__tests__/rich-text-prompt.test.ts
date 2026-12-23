import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPageMechanicsPrompt } from "../prompts";

test("Avo is taught the current rich-text structure for pages and footers", () => {
  for (const builder of ["page", "footer"] as const) {
    const prompt = buildPageMechanicsPrompt(builder);
    assert.match(prompt, /props\.value is the complete rich-text block array/);
    assert.match(prompt, /"marks":\{"bold":true\}/);
    assert.match(prompt, /do not use Plate nodes/);
  }
});
