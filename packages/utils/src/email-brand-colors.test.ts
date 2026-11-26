import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  resolveEmailBrandColors,
  stylingColorToHex,
} from "./email-brand-colors";

describe("stylingColorToHex", () => {
  it("normalizes hex", () => {
    assert.equal(stylingColorToHex("#0f172a"), "#0F172A");
  });

  it("converts HSL channels", () => {
    const hex = stylingColorToHex("222.2 47.4% 11.2%");
    assert.ok(hex?.startsWith("#"));
  });
});

describe("resolveEmailBrandColors", () => {
  it("uses fallbacks when styling is empty", () => {
    const colors = resolveEmailBrandColors();
    assert.equal(colors.primary, "#0F172A");
    assert.equal(colors.card, "#FFFFFF");
  });

  it("prefers workspace primary/secondary and derives foregrounds", () => {
    const colors = resolveEmailBrandColors({
      colors: [
        { type: "primary", value: "#2563EB" },
        { type: "secondary", value: "#DBEAFE" },
      ],
    });

    assert.equal(colors.primary, "#2563EB");
    assert.equal(colors.primaryForeground, "#FFFFFF");
    assert.equal(colors.secondary, "#DBEAFE");
    assert.equal(colors.secondaryForeground, "#0F172A");
  });
});
