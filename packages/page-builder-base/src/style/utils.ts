import {
  getExpressionError,
  MAX_EXPRESSION_LENGTH,
} from "@hacado/builder/helpers";
import * as z from "zod";
import { ALL_STYLES, allStyles, AllStylesNames } from "./styles";
import {
  BaseStyleDictionary,
  BlockStyles,
  StyleDefinition,
  StyleDictionary,
  StyleSupport,
} from "./types";
import {
  AllOrPerCorner,
  AllOrPerSide,
  FourSideValues,
  isPerCornerValue,
  isPerSideValue,
  NumberValueWithUnit,
  NumberValueWithUnitOrKeyword,
  NumberValueWithUnitOrUnitless,
  PerCornerKey,
  perCornerKeys,
  PerSideKey,
  perSideKeys,
  zBreakpoint,
  zStateWithTarget,
} from "./zod";

// Helper function to check if a style is allowed for a block
export function isStyleAllowed(
  styleName: AllStylesNames,
  support?: StyleSupport,
): boolean {
  if (!support) return true;
  if (support.blockedStyles?.includes(styleName)) {
    return false;
  }

  if (support.allowedStyles && support.allowedStyles.length > 0) {
    return support.allowedStyles.includes(styleName);
  }

  return true;
}

export function filterStyleDefinitions<
  T extends StyleSupport,
  FinalKeys extends AllStylesNames = T["allowedStyles"] extends AllStylesNames[]
    ? Exclude<
        T["allowedStyles"][number],
        T["blockedStyles"] extends AllStylesNames[]
          ? T["blockedStyles"][number]
          : never
      >
    : Exclude<
        AllStylesNames,
        T["blockedStyles"] extends AllStylesNames[]
          ? T["blockedStyles"][number]
          : never
      >,
>(support: T): Pick<typeof ALL_STYLES, FinalKeys> {
  let keys: AllStylesNames[] = allStyles.map((s) => s.name as AllStylesNames);

  if (support.allowedStyles) {
    keys = keys.filter((k) => support.allowedStyles!.includes(k));
  }

  if (support.blockedStyles) {
    keys = keys.filter((k) => !support.blockedStyles!.includes(k));
  }

  const result = Object.fromEntries(
    keys.map(
      (k) =>
        [k, allStyles.find((s) => s.name === k)!] as [
          AllStylesNames,
          StyleDefinition<any>,
        ],
    ),
  ) as Pick<typeof ALL_STYLES, FinalKeys>;

  return result;
}

const MAX_FIELD_EXPRESSIONS = 50;

const zFieldExpressions = z
  .record(
    z.string().regex(/^(|\w+(\.\w+)*)$/),
    z
      .string()
      .trim()
      .max(MAX_EXPRESSION_LENGTH)
      .refine((code) => !code || !getExpressionError(code), {
        message: "builder.pageBuilder.styles.expression.invalid",
      }),
  )
  .refine((map) => Object.keys(map).length <= MAX_FIELD_EXPRESSIONS)
  .optional()
  .nullable()
  .describe(
    'Optional field path to expression, evaluated with block args (e.g. a loop item and its index). "" is the whole value; nested fields use dotted paths into value ("top", "x", "functions.0.values.1"). Each result replaces that field; value stays as the fallback. Example: { "": "mediaIndex % 2 === 0 ? \\"16rem\\" : \\"12rem\\"" } or { "top": "`${mediaIndex}rem`" }.',
  );

// Main function to build styles schema
export function getStylesSchema<T extends BaseStyleDictionary>(
  styleDefinitions: StyleDictionary<T>,
): z.ZodType<BlockStyles<T> | null | undefined> {
  const baseSchema = Object.values(styleDefinitions).reduce(
    (map, style) => {
      const condition = {
        breakpoint: z.array(zBreakpoint).optional().nullable(),
        state: z.array(zStateWithTarget).optional().nullable(),
      };

      const variant = z.object({
        value: style.schema,
        ...condition,
        ...(style.allowExpression === false
          ? {}
          : { expressions: zFieldExpressions }),
      });

      map[style.name] = z
        .array(variant)
        .optional()
        .nullable()
        .describe(style.description ?? String(style.name));

      return map;
    },
    {} as Record<string, z.ZodType>,
  );

  return z
    .object(baseSchema)
    .optional()
    .nullable()
    .describe(
      "Optional responsive style map keyed by property name. Each value is a variant list with value/breakpoint/state; a variant may add expressions to compute the whole value or single fields from block args (e.g. a loop item index). Prefer design tokens for colors and fonts.",
    ) as z.ZodType<BlockStyles<T> | null | undefined>;
}

export const renderRawNumberWithUnitCss = (
  value: NumberValueWithUnit | NumberValueWithUnitOrUnitless,
) => {
  if (!value) return null;

  return `${value.value}${value.unit}`;
};

export const renderRawNumberWithUnitOrKeywordCss = <T extends string>(
  value: NumberValueWithUnitOrKeyword<T> | null | undefined,
): string => {
  if (value === null || typeof value === "undefined") {
    return "inherit";
  }

  if (typeof value === "object" && value !== null) {
    return renderRawNumberWithUnitCss(value) ?? "inherit";
  }

  return value;
};

export const renderFourSideValuesCss = (
  value: FourSideValues,
  prefix?: string,
) => {
  return Object.entries(value)
    .filter(([_, val]) => !!val)
    .map(([key, val]) => {
      return `${prefix ? `${prefix}-` : ""}${key}: ${renderRawNumberWithUnitOrKeywordCss(val)};`;
    })
    .join("\n");
};

const cornerToCss: Record<PerCornerKey, string> = {
  topLeft: "top-left",
  topRight: "top-right",
  bottomRight: "bottom-right",
  bottomLeft: "bottom-left",
};

const defaultSideLonghand = (shorthand: string, side: PerSideKey) => {
  const separator = shorthand.lastIndexOf("-");
  if (separator === -1) {
    return `${shorthand}-${side}`;
  }

  return `${shorthand.slice(0, separator)}-${side}${shorthand.slice(separator)}`;
};

export const renderAllOrPerSideCss = <T>(
  value: AllOrPerSide<T> | null | undefined,
  shorthand: string,
  renderValue: (v: T) => string | null | undefined,
  longhand: (side: PerSideKey) => string = (side) =>
    defaultSideLonghand(shorthand, side),
): string | null => {
  if (value == null) return null;

  if (!isPerSideValue(value)) {
    const css = renderValue(value);
    if (!css) return null;

    return `${shorthand}: ${css};`;
  }

  const lines = perSideKeys.flatMap((side) => {
    const slot = value[side];
    if (slot == null) return [];

    const css = renderValue(slot);
    if (!css) return [];

    return [`${longhand(side)}: ${css};`];
  });

  return lines.length ? lines.join("\n") : null;
};

export const renderAllOrPerCornerCss = <T>(
  value: AllOrPerCorner<T> | null | undefined,
  shorthand: string,
  renderValue: (v: T) => string | null | undefined,
  longhand: (corner: PerCornerKey) => string = (corner) =>
    `border-${cornerToCss[corner]}-radius`,
): string | null => {
  if (value == null) return null;

  if (!isPerCornerValue(value)) {
    const css = renderValue(value);
    if (!css) return null;

    return `${shorthand}: ${css};`;
  }

  const lines = perCornerKeys.flatMap((corner) => {
    const slot = value[corner];
    if (slot == null) return [];

    const css = renderValue(slot);
    if (!css) return [];

    return [`${longhand(corner)}: ${css};`];
  });

  return lines.length ? lines.join("\n") : null;
};
