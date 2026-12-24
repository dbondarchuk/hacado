import { evaluate } from "@hacado/utils/expression";

/** Set on resolved variants: field path to raw expression result, applied by the style renderer. */
export const FIELD_RESULTS_KEY = "fieldResults";

type Variant = Record<string, unknown> & { expressions?: unknown };

const getExpressions = (variant: unknown): Record<string, string> | null => {
  const expressions =
    variant && typeof variant === "object"
      ? (variant as Variant).expressions
      : undefined;

  if (!expressions || typeof expressions !== "object") return null;

  const entries = Object.entries(expressions).filter(
    ([, code]) => typeof code === "string" && !!code.trim(),
  );

  return entries.length ? Object.fromEntries(entries) : null;
};

export const hasStyleExpressions = (style: unknown): boolean =>
  !!style &&
  typeof style === "object" &&
  Object.values(style).some(
    (variants) =>
      Array.isArray(variants) && variants.some((v) => !!getExpressions(v)),
  );

function mapVariants<T>(style: T, map: (variant: Variant) => Variant): T {
  const result: Record<string, unknown> = {};
  for (const [name, variants] of Object.entries(style as object)) {
    result[name] = Array.isArray(variants)
      ? variants.map((variant) =>
          getExpressions(variant) ? map(variant) : variant,
        )
      : variants;
  }

  return result as T;
}

/**
 * Evaluates each variant's field `expressions` against args into
 * `fieldResults`. Fields whose expression throws or yields nothing are left
 * out, so the fixed `value` stays as the fallback. Returns the input
 * untouched when nothing needs resolving.
 */
export function resolveStyleExpressions<T>(
  style: T,
  args: Record<string, any> | undefined,
): T {
  if (!hasStyleExpressions(style)) return style;

  return mapVariants(style, (variant) => {
    const { expressions: _expressions, ...rest } = variant;
    const results: Record<string, unknown> = {};
    for (const [path, code] of Object.entries(getExpressions(variant)!)) {
      try {
        const value = evaluate(code, args ?? {});
        if (value !== undefined && value !== null && value !== "") {
          results[path] = value;
        }
      } catch {
        // falls back to the fixed value
      }
    }

    return Object.keys(results).length
      ? { ...rest, [FIELD_RESULTS_KEY]: results }
      : rest;
  });
}

/** Drops field expressions (used while their data is still loading); fixed values remain. */
export function stripStyleExpressions<T>(style: T): T {
  if (!hasStyleExpressions(style)) return style;

  return mapVariants(style, ({ expressions: _expressions, ...rest }) => rest);
}
