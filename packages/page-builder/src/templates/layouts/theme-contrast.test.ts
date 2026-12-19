import assert from "node:assert/strict";
import test from "node:test";
import {
  getPackSuggestedStyling,
  mergePackStylingForInstall,
  PACK_THEMES,
  packThemeToStyling,
} from "./theme";

function luminance(hex: string): number {
  const channels = hex
    .replace(/^#/, "")
    .match(/.{2}/g)
    ?.map((value) => parseInt(value, 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );

  assert.ok(channels && channels.length === 3, `Invalid color: ${hex}`);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

test("all template themes have readable text and button colors", () => {
  const pairs = [
    ["background", "foreground"],
    ["card", "card-foreground"],
    ["primary", "primary-foreground"],
    ["muted", "muted-foreground"],
  ] as const;

  for (const [id, theme] of Object.entries(PACK_THEMES)) {
    const colors = Object.fromEntries(
      (packThemeToStyling(theme).colors ?? []).map(({ type, value }) => [
        type,
        value,
      ]),
    );

    for (const [background, foreground] of pairs) {
      const a = luminance(colors[background]);
      const b = luminance(colors[foreground]);
      const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(
        contrast >= 4.5,
        `${id}: ${background}/${foreground} ${contrast}`,
      );
    }
  }
});

test("install preview and selection use the chosen pack's colors and fonts", () => {
  const existing = {
    colors: [{ type: "primary" as const, value: "#0000ff" }],
    fonts: { primary: "Inter" as const, tertiary: "Inter" as const },
  };

  const salon = mergePackStylingForInstall("salon", existing);
  const spa = mergePackStylingForInstall("spa", existing);
  assert.deepEqual(salon.colors, getPackSuggestedStyling("salon").colors);
  assert.deepEqual(spa.colors, getPackSuggestedStyling("spa").colors);
  assert.notDeepEqual(salon.colors, spa.colors);
  assert.equal(salon.fonts?.primary, PACK_THEMES.salon.fonts.primary);
  assert.equal(spa.fonts?.secondary, PACK_THEMES.spa.fonts.secondary);
  assert.equal(salon.fonts?.tertiary, "Inter");
});
