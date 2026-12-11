import { FIELD_RESULTS_KEY } from "@hacado/builder/helpers";
import { getSchemaAtPath, parseFieldPath, setAtPath } from "./fields";
import { StyleDefinition } from "./types";
import { units } from "./zod";

const DIMENSION_RE = new RegExp(
  `^(-?\\d*\\.?\\d+)\\s*(${units.map((unit) => unit.replace("%", "\\%")).join("|")})?$`,
);

/** Characters that could end the declaration or rule an expression value lands in. */
const UNSAFE_CSS_RE = /[;{}<>\\]|\/\*/;

export function isCssSafe(value: unknown): boolean {
  if (typeof value === "string") return !UNSAFE_CSS_RE.test(value);
  if (Array.isArray(value)) return value.every(isCssSafe);
  if (value && typeof value === "object") {
    return Object.values(value).every(isCssSafe);
  }

  return true;
}

function candidates(raw: unknown): unknown[] {
  const list: unknown[] = [raw];
  if (typeof raw === "number" && Number.isFinite(raw)) {
    list.push(
      { value: raw, unit: "" },
      { value: raw, unit: "px" },
      String(raw),
    );
  }

  if (typeof raw === "string") {
    const text = raw.trim();
    if (text === "true" || text === "false") list.push(text === "true");
    const dimension = DIMENSION_RE.exec(text);
    if (dimension) {
      const value = Number(dimension[1]);
      const unit = dimension[2];
      if (unit) {
        list.push({ value, unit });
      } else {
        list.push(value, { value, unit: "" }, { value, unit: "px" });
      }
    }

    if (text !== raw) list.push(text);
    if (/^[[{"]/.test(text)) {
      try {
        list.push(JSON.parse(text));
      } catch {
        // not JSON
      }
    }
  }

  return list;
}

/**
 * Turns an expression result into a value the style's schema accepts
 * (`"12rem"` to `{ value: 12, unit: "rem" }`, `"flex"` as is, ...), or `null`
 * when nothing fits. Results that could break out of the CSS rule are rejected.
 */
export function coerceStyleValue(
  definition: Pick<StyleDefinition<any>, "schema">,
  raw: unknown,
): unknown {
  for (const candidate of candidates(raw)) {
    const parsed = definition.schema.safeParse(candidate);
    if (parsed.success && isCssSafe(parsed.data)) return parsed.data;
  }

  return null;
}

export const getFieldResults = (
  variant: unknown,
): Record<string, unknown> | null => {
  const results =
    variant && typeof variant === "object"
      ? (variant as Record<string, unknown>)[FIELD_RESULTS_KEY]
      : undefined;

  return results && typeof results === "object"
    ? (results as Record<string, unknown>)
    : null;
};

/**
 * Applies evaluated field expressions onto the fixed value. Each result is
 * coerced against its own field's schema and skipped when it does not fit;
 * the combined value must still pass the style schema, otherwise the fixed
 * value is kept.
 */
export function applyFieldResults(
  definition: Pick<StyleDefinition<any>, "schema">,
  value: unknown,
  results: Record<string, unknown>,
): unknown {
  const paths = Object.keys(results).sort((a, b) => a.length - b.length);
  let next = value;
  for (const path of paths) {
    const schema = getSchemaAtPath(definition.schema, next, path);
    if (!schema) continue;

    const coerced = coerceStyleValue({ schema }, results[path]);
    if (coerced === null) continue;

    next = setAtPath(next, parseFieldPath(path), coerced);
  }

  if (next === value) return value;

  const parsed = definition.schema.safeParse(next);
  return parsed.success && isCssSafe(parsed.data) ? parsed.data : value;
}
