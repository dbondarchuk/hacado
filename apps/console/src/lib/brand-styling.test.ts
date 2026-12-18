import assert from "node:assert/strict";
import { test } from "node:test";
import { prospectBrandStyles, prospectFontsUrl } from "./brand-styling";
import type { DemoGenerationContext } from "./types";

const brief: DemoGenerationContext = {
  businessName: "Example",
  industry: "hair-salon",
  services: [{ name: "Cut" }],
};

test("applies brand overrides and font roles", () => {
  const custom: DemoGenerationContext = {
    ...brief,
    styling: {
      colors: [
        { type: "primary", value: "#0f0" },
        { type: "background", value: "#fff" },
      ],
      fonts: { primary: "Inter", secondary: "Playfair Display" },
    },
  };

  const style = prospectBrandStyles(custom, true) as Record<string, string>;
  assert.equal(style["--value-primary-color"], "120 100% 50%");
  assert.equal(style["--primary"], "120 100% 50%");
  assert.equal(style["--primary-foreground"], "0 0% 0%");
  assert.equal(style["--value-background-color"], "0 0% 100%");
  assert.equal(style["--font-primary-value"], '"Inter", sans-serif');
  assert.equal(style["--font-secondary-value"], '"Playfair Display", serif');
  assert.match(prospectFontsUrl(custom)!, /family=Inter/);
  assert.equal(prospectFontsUrl(brief), undefined);
  const dark = prospectBrandStyles(
    { ...brief, styling: { colors: [{ type: "primary", value: "#111111" }] } },
    true,
  ) as Record<string, string>;

  assert.equal(dark["--primary-foreground"], "0 0% 100%");
  const explicit = prospectBrandStyles(
    {
      ...brief,
      styling: { colors: [{ type: "primary-foreground", value: "#fff" }] },
    },
    true,
  ) as Record<string, string>;

  assert.equal(explicit["--primary-foreground"], "0 0% 100%");
});
