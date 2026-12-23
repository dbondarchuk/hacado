import { EMAIL_BRAND_COLOR_FALLBACK } from "@hacado/utils/email-brand-colors";
import Color from "color";

export type EmailColors = Record<string, unknown> | undefined;

/** Drop unresolved browser-only CSS functions from non-color properties. */
export function emailStyleValue<T extends string | number | undefined | null>(
  value: T,
): Exclude<T, null> | undefined {
  if (value == null) return undefined;
  if (typeof value !== "string") return value as Exclude<T, null>;

  let resolved: string = value;
  for (let i = 0; i < 8; i++) {
    const next = resolved.replace(
      /var\(\s*--[\w-]+\s*,\s*([^()]+)\)/gi,
      (_, fallback: string) => fallback.trim(),
    );

    if (next === resolved) break;

    resolved = next;
  }

  return /\b(?:var|hsla?)\s*\(/i.test(resolved)
    ? undefined
    : (resolved as Exclude<T, null>);
}

/** Retain usable fallback fonts if a browser-only font variable is present. */
export function emailFontFamily(value: string | undefined): string | undefined {
  if (typeof value !== "string" || !value) return undefined;

  const resolved = value.replace(
    /var\(\s*--[\w-]+\s*(?:,\s*([^()]+))?\)/gi,
    (_, fallback: string | undefined) => fallback?.trim() ?? "",
  );

  const result = resolved
    .replace(/^\s*,\s*/, "")
    .replace(/,\s*,/g, ",")
    .replace(/,\s*$/, "")
    .trim();

  return emailStyleValue(result || undefined);
}

function tokenValue(name: string, colors: EmailColors): string | undefined {
  const token = name.replace(/^value-/, "").replace(/-color$/, "");
  const key = token.replace(/-([a-z])/g, (_, letter: string) =>
    letter.toUpperCase(),
  );

  const fallback = Object.prototype.hasOwnProperty.call(
    EMAIL_BRAND_COLOR_FALLBACK,
    key,
  )
    ? (EMAIL_BRAND_COLOR_FALLBACK as Record<string, string>)[key]
    : undefined;

  const value =
    colors && Object.prototype.hasOwnProperty.call(colors, key)
      ? colors[key]
      : undefined;

  return typeof value === "string" && value.trim() ? value : fallback;
}

/** Convert HSL to hex (or RGBA when transparent), retaining direct CSS colors. */
function directColor(value: string, alpha?: number): string | undefined {
  const raw = value.trim();
  if (!raw || /\bvar\s*\(/i.test(raw)) return undefined;

  const channels = /^[+-]?[\d.]+\s+[\d.]+%\s+[\d.]+%$/.test(raw);
  if (!channels && !/^hsla?\s*\(/i.test(raw) && alpha === undefined) {
    return /\b(?:var|hsla?)\s*\(/i.test(raw) ? undefined : raw;
  }

  try {
    const modern = /^hsla?\(\s*([^/]+)\s*\/\s*([\d.]+%?)\s*\)$/i.exec(raw);
    const modernAlpha = modern
      ? Number.parseFloat(modern[2]) / (modern[2].endsWith("%") ? 100 : 1)
      : undefined;

    const opacity = alpha ?? modernAlpha;
    if (
      opacity !== undefined &&
      (!Number.isFinite(opacity) || opacity < 0 || opacity > 1)
    ) {
      return undefined;
    }

    const normalized = channels
      ? `hsl(${raw})`
      : modern
        ? `hsl(${modern[1].trim()})`
        : raw.replace(/^hsla?/i, (prefix) => prefix.toLowerCase());

    let color = Color(normalized);
    if (opacity !== undefined) color = color.alpha(opacity);
    return color.alpha() < 1 ? color.rgb().string() : color.hex();
  } catch {
    return undefined;
  }
}

/** Resolve known theme colors and CSS fallbacks without leaking var() or hsl(). */
export function emailColor(
  value: unknown,
  colors: EmailColors,
): string | undefined {
  return resolveEmailColor(value, colors, 0);
}

function resolveEmailColor(
  value: unknown,
  colors: EmailColors,
  depth: number,
): string | undefined {
  if (typeof value !== "string" || !value.trim() || depth > 8) return undefined;

  const raw = value.trim();
  const wrapped =
    /^hsla?\(\s*(var\([\s\S]*\))\s*(?:[\/,]\s*([\d.]+%?))?\s*\)$/i.exec(raw);

  const variable = /^var\(\s*--([\w-]+)\s*(?:,\s*([\s\S]+))?\)$/i.exec(
    wrapped?.[1] ?? raw,
  );

  if (variable) {
    const chosen =
      tokenValue(variable[1].toLowerCase(), colors) ?? variable[2]?.trim();

    if (!chosen) return undefined;

    let resolved = resolveEmailColor(chosen, colors, depth + 1);
    if (!resolved) {
      const fallback =
        variable[2]?.trim() ?? tokenValue(variable[1].toLowerCase(), undefined);

      if (fallback && fallback !== chosen) {
        resolved = resolveEmailColor(fallback, colors, depth + 1);
      }
    }

    if (!resolved) return undefined;

    const alphaText = wrapped?.[2];
    const alpha = alphaText
      ? Number.parseFloat(alphaText) / (alphaText.endsWith("%") ? 100 : 1)
      : undefined;

    if (
      alpha !== undefined &&
      (!Number.isFinite(alpha) || alpha < 0 || alpha > 1)
    ) {
      return undefined;
    }

    return alpha === undefined ? resolved : directColor(resolved, alpha);
  }

  if (/\bvar\s*\(/i.test(raw)) return undefined;

  return directColor(raw);
}
