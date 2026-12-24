import {
  getExpressionError,
  MAX_EXPRESSION_LENGTH,
} from "@hacado/utils/expression";
import * as z from "zod";
import type { BaseStyleDictionary, BlockStyles } from "./types";
import { zBreakpoint, zStateWithTarget } from "./zod";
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
export function getStylesSchema<
  T extends BaseStyleDictionary,
>(styleDefinitions: {
  [K in keyof T]: {
    name: string;
    schema: T[K];
    description?: string;
    allowExpression?: boolean;
  };
}): z.ZodType<BlockStyles<T> | null | undefined> {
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
