import * as z from "zod";
import { zColor } from "./zod";

export type StyleFieldKey = string | number;

export type StyleFieldHint = {
  number?: { min?: number; max?: number };
  length?: { units: string[] };
  color?: true;
  boolean?: true;
  text?: true;
  keywords?: string[];
};

export type StyleField = {
  /** Dotted path into the style value; `""` is the whole value. */
  path: string;
  keys: StyleFieldKey[];
  schema: z.ZodType;
  hint: StyleFieldHint;
};

type Def = {
  type: string;
  innerType?: z.ZodType;
  shape?: Record<string, z.ZodType>;
  element?: z.ZodType;
  options?: z.ZodType[];
  entries?: Record<string, string | number>;
  values?: unknown[];
};

const WRAPPER_TYPES = new Set([
  "optional",
  "nullable",
  "default",
  "prefault",
  "catch",
  "readonly",
  "nonoptional",
]);

const defOf = (schema: z.ZodType) =>
  (schema as unknown as { _zod: { def: Def } })._zod.def;

function unwrap(schema: z.ZodType): z.ZodType {
  let current = schema;
  while (WRAPPER_TYPES.has(defOf(current).type) && defOf(current).innerType) {
    current = defOf(current).innerType!;
  }

  return current;
}

const isLengthObject = (schema: z.ZodType) => {
  const def = defOf(schema);
  return def.type === "object" && !!def.shape?.value && !!def.shape?.unit;
};

function isLeaf(schema: z.ZodType): boolean {
  const inner = unwrap(schema);
  if (inner === zColor) return true;

  const def = defOf(inner);
  if (def.type === "object") return isLengthObject(inner);
  if (def.type === "array") return false;
  if (def.type === "union") return def.options!.every(isLeaf);

  return true;
}

function pickOption(options: z.ZodType[], value: unknown) {
  return (
    options.find((option) => option.safeParse(value).success) ??
    options.find((option) => !isLeaf(option))
  );
}

function enumValues(def: Def): string[] {
  if (def.type === "enum") return Object.values(def.entries ?? {}).map(String);
  if (def.type === "literal") return (def.values ?? []).map(String);

  return [];
}

/** What kind of value a leaf field takes, for hints next to its expression box. */
export function describeLeaf(schema: z.ZodType): StyleFieldHint {
  const inner = unwrap(schema);
  if (inner === zColor) return { color: true };

  const def = defOf(inner);
  switch (def.type) {
    case "number": {
      const number = inner as z.ZodNumber;
      const min = Number.isFinite(number.minValue)
        ? number.minValue!
        : undefined;

      const max = Number.isFinite(number.maxValue)
        ? number.maxValue!
        : undefined;

      return { number: { min, max } };
    }

    case "boolean":
      return { boolean: true };
    case "string":
      return { text: true };
    case "enum":
    case "literal":
      return { keywords: enumValues(def) };
    case "object": {
      if (!isLengthObject(inner)) return { text: true };

      const unitDef = defOf(unwrap(def.shape!.unit));
      const units =
        unitDef.type === "union"
          ? unitDef.options!.flatMap((option) =>
              enumValues(defOf(unwrap(option))),
            )
          : enumValues(unitDef);

      return { length: { units } };
    }

    case "union": {
      const hint: StyleFieldHint = {};
      for (const option of def.options!) {
        const part = describeLeaf(option);
        if (part.number) hint.number = part.number;
        if (part.length) hint.length = part.length;
        if (part.color) hint.color = true;
        if (part.boolean) hint.boolean = true;
        if (part.text) hint.text = true;
        if (part.keywords) {
          hint.keywords = [...(hint.keywords ?? []), ...part.keywords];
        }
      }

      return hint;
    }

    default:
      return { text: true };
  }
}

function walk(
  schema: z.ZodType,
  value: unknown,
  keys: StyleFieldKey[],
  out: StyleField[],
) {
  const inner = unwrap(schema);
  const push = (leaf: z.ZodType) =>
    out.push({
      path: keys.join("."),
      keys,
      schema: leaf,
      hint: describeLeaf(leaf),
    });

  if (isLeaf(inner)) return push(schema);

  const def = defOf(inner);
  const record =
    value && typeof value === "object" ? (value as any) : undefined;

  switch (def.type) {
    case "object":
      for (const [key, child] of Object.entries(def.shape!)) {
        walk(child, record?.[key], [...keys, key], out);
      }

      return;
    case "array":
      if (Array.isArray(value)) {
        value.forEach((item, index) =>
          walk(def.element!, item, [...keys, index], out),
        );
      }

      return;
    case "union": {
      const option = pickOption(def.options!, value);
      if (!option || isLeaf(option)) return push(schema);

      return walk(option, value, keys, out);
    }

    default:
      return push(schema);
  }
}

/**
 * Fields of a style value that can each take an expression, following the
 * current value through unions (all sides vs per side) and arrays (one entry
 * per transform function). A single-value style has one field with path `""`.
 */
export function describeStyleFields(
  schema: z.ZodType,
  value: unknown,
): StyleField[] {
  const out: StyleField[] = [];
  walk(schema, value, [], out);
  return out;
}

export const parseFieldPath = (path: string): StyleFieldKey[] =>
  path === ""
    ? []
    : path.split(".").map((key) => (/^\d+$/.test(key) ? Number(key) : key));

/** Leaf schema at `path`, resolved against the current value. */
export function getSchemaAtPath(
  schema: z.ZodType,
  value: unknown,
  path: string,
): z.ZodType | undefined {
  return describeStyleFields(schema, value).find((field) => field.path === path)
    ?.schema;
}

/** Immutable set; missing containers are created as arrays for numeric keys. */
export function setAtPath(
  value: unknown,
  keys: StyleFieldKey[],
  next: unknown,
): unknown {
  if (!keys.length) return next;

  const [key, ...rest] = keys;
  const current =
    value && typeof value === "object" ? (value as any) : undefined;

  if (typeof key === "number") {
    const list = Array.isArray(current) ? [...current] : [];
    list[key] = setAtPath(list[key], rest, next);
    return list;
  }

  return { ...(current ?? {}), [key]: setAtPath(current?.[key], rest, next) };
}
