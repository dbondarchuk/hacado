import { AllKeys } from "@hacado/i18n";
import * as z from "zod";
import type { AllStylesNames } from "./definitions";
import { Breakpoint, StateWithTarget } from "./zod";

// Style category union type
export type StyleCategory =
  | "typography"
  | "layout"
  | "spacing"
  | "background"
  | "effects"
  | "border"
  | "misc";

export type BaseStyleDictionary = {
  [name: string]: z.ZodType<any, any>;
};

// Style definition interface
export interface StyleDefinition<
  T extends z.ZodType<any, any>,
  TName extends string = any,
> {
  name: TName;
  label: AllKeys;
  /** Short English hint for AI / tooling (not i18n). */
  description?: string;
  icon: (props: { className?: string }) => React.ReactNode;
  category: StyleCategory;
  schema: T;
  defaultValue?: z.infer<T>;
  renderToCSS: (
    value?: z.infer<T> | null | undefined,
    isEditor?: boolean,
  ) => string | null;
  component: React.ComponentType<{
    value: z.infer<T>;
    onChange: (value: z.infer<T>) => void;
    /** Present while fx is on, for styles with `inlineFieldExpressions`. */
    expressions?: FieldExpressionsControl;
  }>;
  // Optional selector to indicate if this style should be applied to children
  selector?: string;
  /** False for free-text styles (raw CSS, content) that must not take an expression. */
  allowExpression?: boolean;
  /** The component edits field expressions in place (fx per side / axis) instead of the generated rows. */
  inlineFieldExpressions?: boolean;
}

/** Field path to expression; `undefined` turns the field's expression off. */
export type FieldExpressionsControl = {
  values: Record<string, string>;
  onChange: (path: string, code: string | undefined) => void;
};

// Style variant interface
export interface StyleVariant<T extends z.ZodType> {
  breakpoint?: Breakpoint[] | null;
  state?: StateWithTarget[] | null;
  value: z.infer<T>;
  /**
   * Field path (`""` for the whole value, `top`, `functions.0.values.1`) to an
   * expression evaluated with block args at render time. Its result replaces
   * that field of `value`; `value` stays as the fallback.
   */
  expressions?: Record<string, string> | null;
}

export type StyleVariantValue = {
  breakpoint?: Breakpoint[] | null;
  state?: StateWithTarget[] | null;
  value?: unknown;
  expressions?: Record<string, string> | null;
};

type CatalogStyles = {
  [K in AllStylesNames]: z.ZodType<any, any>;
};

/**
 * Variant lists for a style dictionary. `value` is unknown so block props do
 * not infer every Zod schema. Bare `BlockStyles` uses the shared catalog names.
 */
export type BlockStyles<T extends BaseStyleDictionary = CatalogStyles> = {
  [K in keyof T]?: StyleVariantValue[] | null;
};

export type StyleDictionary<T extends BaseStyleDictionary> = {
  [name in keyof T]: StyleDefinition<T[name], Extract<name, string>>;
};

// Style support configuration
export interface StyleSupport {
  allowedStyles?: AllStylesNames[];
  blockedStyles?: AllStylesNames[];
  // customStyles?: StyleDefinition[];
}
