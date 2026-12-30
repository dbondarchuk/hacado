import { resolveCatalogDefaultValue } from "@hacado/ai-builder-core";
import { EditorBlockDefaults } from "@hacado/page-builder/blocks/defaults";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

/** Keep aligned with `EditorBlocksSchema` keys in page-builder/blocks/schema. */
const EDITOR_BLOCK_SCHEMA_KEYS = [
  "Image",
  "Button",
  "Link",
  "Heading",
  "Text",
  "Spacer",
  "PageLayout",
  "Container",
  "GridContainer",
  "FluidLayout",
  "PageHero",
  "ConditionalContainer",
  "ForeachContainer",
  "BookingSimple",
  "BookingModern",
  "Carousel",
  "Video",
  "Media",
  "YouTubeVideo",
  "Popup",
  "StickyBanner",
  "InlineText",
  "CatalogValue",
  "TypewriterText",
  "PhraseCycle",
  "Accordion",
  "AccordionItem",
  "InlineContainer",
  "Icon",
  "RatingStars",
  "CustomHTML",
  "BeforeAfter",
  "Lightbox",
  "Redirect",
  "ModifyAppointmentFormSimple",
  "ModifyAppointmentFormModern",
  "BookingConfirmationSimple",
  "BookingConfirmationModern",
  "MarketingScrollingLogos",
  "MarketingFeatureItem",
  "MarketingFeaturesShowcase",
  "Table",
  "MarketingBrowserCarousel",
] as const;

describe("EditorBlockDefaults coverage", () => {
  it("covers every EditorBlocksSchema type with a resolvable defaultValue", () => {
    const missing = EDITOR_BLOCK_SCHEMA_KEYS.filter(
      (key) => !(key in EditorBlockDefaults),
    );

    assert.deepEqual(missing, [], `Missing defaults: ${missing.join(", ")}`);

    for (const key of EDITOR_BLOCK_SCHEMA_KEYS) {
      const resolved = resolveCatalogDefaultValue(EditorBlockDefaults[key]);
      assert.ok(resolved != null, `${key} defaultValue resolves to empty`);
    }
  });
});
