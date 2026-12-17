import {
  colors as colorTypes,
  fontName,
} from "@hacado/types/configuration/styling";
import { buildGoogleFontsUrl } from "@hacado/utils/fonts";
import type { CSSProperties } from "react";
import type { ProspectDemoBrief } from "./types";

function hexToHsl(value: string): string {
  const raw = value.slice(1);
  const hex =
    raw.length === 3 ? [...raw].map((digit) => digit + digit).join("") : raw;

  const [r, g, b] = [0, 2, 4].map(
    (index) => parseInt(hex.slice(index, index + 2), 16) / 255,
  );

  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min;

  const lightness = (max + min) / 2;
  const saturation =
    delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  const hue =
    delta === 0
      ? 0
      : max === r
        ? 60 * (((g - b) / delta) % 6)
        : max === g
          ? 60 * ((b - r) / delta + 2)
          : 60 * ((r - g) / delta + 4);

  return `${(hue + 360) % 360} ${saturation * 100}% ${lightness * 100}%`;
}

function contrastingText(value: string): string {
  const raw = value.slice(1);
  const hex =
    raw.length === 3 ? [...raw].map((digit) => digit + digit).join("") : raw;

  const channels = [0, 2, 4]
    .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );

  const luminance =
    channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;

  return luminance > 0.179 ? "0 0% 0%" : "0 0% 100%";
}

/** Scope brand tokens to a demo or builder, keeping console chrome independent. */
export function prospectBrandStyles(
  brief: ProspectDemoBrief,
  includeSemantic = false,
): CSSProperties {
  const variables: Record<string, string> = {};
  const colors = [...(brief.styling?.colors ?? [])];
  if (brief.primaryColor && !colors.some((item) => item.type === "primary")) {
    colors.push({ type: "primary", value: brief.primaryColor });
  }

  const primary = colors.find((item) => item.type === "primary");
  if (
    primary &&
    /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(primary.value) &&
    !colors.some((item) => item.type === "primary-foreground")
  ) {
    const foreground = contrastingText(primary.value);
    variables["--value-primary-foreground-color"] = foreground;
    if (includeSemantic) variables["--primary-foreground"] = foreground;
  }

  for (const { type, value } of colors) {
    if (
      !colorTypes.includes(type) ||
      !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)
    ) {
      continue;
    }

    const hsl = hexToHsl(value);
    variables[`--value-${type}-color`] = hsl;
    if (includeSemantic) variables[`--${type}`] = hsl;
  }

  for (const role of ["primary", "secondary", "tertiary"] as const) {
    const family = brief.styling?.fonts?.[role];
    variables[`--font-${role}-value`] =
      family && fontName.safeParse(family).success
        ? `${JSON.stringify(family)}, ${role === "secondary" ? "serif" : "sans-serif"}`
        : `var(--font-${role})`;
  }

  return variables as CSSProperties;
}

export function prospectFontsUrl(brief: ProspectDemoBrief) {
  const fonts = [
    ...new Set(
      Object.values(brief.styling?.fonts ?? {}).filter(
        (name): name is string => !!name,
      ),
    ),
  ];

  return fonts.length ? buildGoogleFontsUrl(...fonts) : undefined;
}
