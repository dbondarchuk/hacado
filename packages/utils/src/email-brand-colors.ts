import {
  colors as colorTokens,
  type StylingConfiguration,
} from "@hacado/types/configuration/styling";
import Color from "color";

/**
 * Flat hex palette for customer email Mustache vars (`{{colors.primary}}`, …).
 * Keys are camelCase so existing templates (`mutedForeground`, …) keep working.
 */
export type EmailBrandColors = {
  background: string;
  foreground: string;
  border: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
};

/** Styling token (`primary-foreground`) → Mustache/arg key (`primaryForeground`). */
export function stylingColorTokenToArgKey(
  token: (typeof colorTokens)[number],
): keyof EmailBrandColors {
  return token.replace(/-([a-z])/g, (_, c: string) =>
    c.toUpperCase(),
  ) as keyof EmailBrandColors;
}

export const EMAIL_BRAND_COLOR_FALLBACK: EmailBrandColors = {
  background: "#F8FAFC",
  foreground: "#0F172A",
  border: "#E2E8F0",
  card: "#FFFFFF",
  cardForeground: "#0F172A",
  popover: "#FFFFFF",
  popoverForeground: "#0F172A",
  primary: "#0F172A",
  primaryForeground: "#F8FAFC",
  secondary: "#F1F5F9",
  secondaryForeground: "#0F172A",
  muted: "#F1F5F9",
  mutedForeground: "#64748B",
  accent: "#F1F5F9",
  accentForeground: "#0F172A",
  destructive: "#EF4444",
  destructiveForeground: "#FFFFFF",
};

type ColorType = (typeof colorTokens)[number];

function isLightHex(hex: string) {
  const full = hex.replace("#", "");
  const normalized =
    full.length === 3
      ? full
          .split("")
          .map((c) => c + c)
          .join("")
      : full;

  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);

  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

function contrastInk(hex: string, light = "#FFFFFF", dark = "#0F172A") {
  try {
    return isLightHex(hex) ? dark : light;
  } catch {
    return dark;
  }
}

/** Accept `#hex`, `hsl(...)`, or raw HSL channels (`H S% L%`). */
export function stylingColorToHex(
  value: string | undefined | null,
): string | undefined {
  if (!value?.trim()) return undefined;

  const raw = value.trim();

  try {
    if (raw.startsWith("#")) {
      return Color(raw).hex().toUpperCase();
    }

    if (raw.startsWith("hsl")) {
      return Color(raw).hex().toUpperCase();
    }

    if (/^[\d.]+\s+[\d.]+%\s+[\d.]+%$/.test(raw)) {
      return Color(`hsl(${raw})`).hex().toUpperCase();
    }

    return Color(raw).hex().toUpperCase();
  } catch {
    return undefined;
  }
}

function readColorMap(
  styling?: StylingConfiguration | null,
): Partial<Record<ColorType, string>> {
  const map: Partial<Record<ColorType, string>> = {};

  for (const entry of styling?.colors ?? []) {
    const hex = stylingColorToHex(entry.value);
    if (hex) map[entry.type] = hex;
  }

  return map;
}

/**
 * Resolve workspace styling into email-safe hex colors.
 * Missing tokens fall back to derived contrast or a neutral palette.
 */
export function resolveEmailBrandColors(
  styling?: StylingConfiguration | null,
): EmailBrandColors {
  const map = readColorMap(styling);
  const primary = map.primary ?? EMAIL_BRAND_COLOR_FALLBACK.primary;
  const secondary = map.secondary ?? EMAIL_BRAND_COLOR_FALLBACK.secondary;
  const background = map.background ?? EMAIL_BRAND_COLOR_FALLBACK.background;
  const foreground = map.foreground ?? EMAIL_BRAND_COLOR_FALLBACK.foreground;
  const card = map.card ?? EMAIL_BRAND_COLOR_FALLBACK.card;
  const muted = map.muted ?? EMAIL_BRAND_COLOR_FALLBACK.muted;
  const accent = map.accent ?? EMAIL_BRAND_COLOR_FALLBACK.accent;
  const destructive = map.destructive ?? EMAIL_BRAND_COLOR_FALLBACK.destructive;
  const popover = map.popover ?? EMAIL_BRAND_COLOR_FALLBACK.popover;

  return {
    background,
    foreground,
    border: map.border ?? EMAIL_BRAND_COLOR_FALLBACK.border,
    card,
    cardForeground: map["card-foreground"] ?? contrastInk(card),
    popover,
    popoverForeground: map["popover-foreground"] ?? contrastInk(popover),
    primary,
    primaryForeground: map["primary-foreground"] ?? contrastInk(primary),
    secondary,
    secondaryForeground: map["secondary-foreground"] ?? contrastInk(secondary),
    muted,
    mutedForeground:
      map["muted-foreground"] ?? EMAIL_BRAND_COLOR_FALLBACK.mutedForeground,
    accent,
    accentForeground: map["accent-foreground"] ?? contrastInk(accent),
    destructive,
    destructiveForeground:
      map["destructive-foreground"] ??
      contrastInk(destructive, "#FFFFFF", "#0F172A"),
  };
}
