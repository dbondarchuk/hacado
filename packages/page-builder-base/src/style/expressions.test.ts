import {
  resolveStyleExpressions,
  stripStyleExpressions,
} from "@hacado/builder/helpers";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as z from "zod";
import {
  applyFieldResults,
  coerceStyleValue,
  getFieldResults,
} from "./expressions";
import { describeStyleFields } from "./fields";
import { TransformSchema } from "./styles/effects/transform/schema";
import {
  getZNumberValueWithUnitOrKeyword,
  zColor,
  zFourSideValues,
  zNumberValueWithUnit,
} from "./zod";

const heightStyle = {
  schema: getZNumberValueWithUnitOrKeyword(["fit-content"]),
};

const paddingStyle = {
  schema: zFourSideValues,
  defaultValue: { top: null, right: null, bottom: null, left: null },
};

const objectPositionStyle = {
  schema: z.object({
    x: z.number().min(0).max(100).optional().nullable(),
    y: z.number().min(0).max(100).optional().nullable(),
  }),
};

const boxShadowStyle = {
  schema: z.object({
    x: z.number().default(0),
    y: z.number().default(0),
    blur: z.number().default(0),
    spread: z.number().default(0),
    color: zColor,
    inset: z.boolean().default(false),
  }),
  defaultValue: {
    x: 0,
    y: 1,
    blur: 3,
    spread: 0,
    color: "transparent",
    inset: false,
  },
};

const transformStyle = { schema: TransformSchema };

const dimension = { schema: zNumberValueWithUnit };
const widthLike = { schema: getZNumberValueWithUnitOrKeyword(["fit-content"]) };
const display = { schema: z.enum(["block", "flex", "none"]) };
const text = { schema: z.string() };

describe("coerceStyleValue", () => {
  it("parses CSS dimension strings and numbers", () => {
    assert.deepEqual(coerceStyleValue(dimension, "12rem"), {
      value: 12,
      unit: "rem",
    });

    assert.deepEqual(coerceStyleValue(dimension, "-1.5px"), {
      value: -1.5,
      unit: "px",
    });

    assert.deepEqual(coerceStyleValue(dimension, 8), { value: 8, unit: "px" });
  });

  it("keeps keywords, enum values and booleans", () => {
    assert.equal(coerceStyleValue(widthLike, "auto"), "auto");
    assert.equal(coerceStyleValue(display, "flex"), "flex");
    assert.equal(coerceStyleValue({ schema: z.boolean() }, "true"), true);
  });

  it("rejects values that do not fit the schema", () => {
    assert.equal(coerceStyleValue(dimension, "12em"), null);
    assert.equal(coerceStyleValue(display, "grid"), null);
  });

  it("rejects values that could break out of the CSS rule", () => {
    assert.equal(coerceStyleValue(text, "red; } body { display: none"), null);
    assert.equal(coerceStyleValue(text, "</style><script>"), null);
    assert.equal(coerceStyleValue(text, "a /* b"), null);
    assert.equal(coerceStyleValue(text, "1fr 2fr"), "1fr 2fr");
  });
});

const paths = (schema: z.ZodType, value: unknown) =>
  describeStyleFields(schema, value).map((field) => field.path);

describe("describeStyleFields", () => {
  it("returns the root field for single-value styles", () => {
    assert.deepEqual(paths(heightStyle.schema, "auto"), [""]);
    assert.deepEqual(paths(display.schema, "flex"), [""]);
  });

  it("lists sides, axes and shadow parts", () => {
    assert.deepEqual(paths(paddingStyle.schema, paddingStyle.defaultValue), [
      "top",
      "bottom",
      "right",
      "left",
    ]);

    assert.deepEqual(paths(objectPositionStyle.schema, { x: 50, y: 50 }), [
      "x",
      "y",
    ]);

    assert.deepEqual(
      paths(boxShadowStyle.schema, boxShadowStyle.defaultValue),
      ["x", "y", "blur", "spread", "color", "inset"],
    );
  });

  it("follows arrays and the union option in use", () => {
    const value = {
      functions: [
        { function: "translateX", values: [{ value: 0, unit: "px" }] },
        { function: "rotate", values: [45] },
      ],
    };

    assert.deepEqual(paths(transformStyle.schema, value), [
      "functions.0.function",
      "functions.0.values.0",
      "functions.1.function",
      "functions.1.values.0",
    ]);

    assert.deepEqual(paths(transformStyle.schema, "none"), [""]);
  });

  it("describes what each field takes", () => {
    const [x] = describeStyleFields(objectPositionStyle.schema, { x: 1, y: 1 });
    assert.deepEqual(x.hint, { number: { min: 0, max: 100 } });

    const [top] = describeStyleFields(paddingStyle.schema, {});
    assert.ok(top.hint.length?.units.includes("rem"));
    assert.ok(top.hint.keywords?.includes("inherit"));
  });
});

describe("applyFieldResults", () => {
  it("replaces the whole value or single fields", () => {
    assert.deepEqual(applyFieldResults(heightStyle, "auto", { "": "16rem" }), {
      value: 16,
      unit: "rem",
    });

    assert.deepEqual(
      applyFieldResults(objectPositionStyle, { x: 50, y: 50 }, { x: 20 }),
      { x: 20, y: 50 },
    );
  });

  it("skips fields whose result does not fit, keeping the fixed value", () => {
    assert.deepEqual(
      applyFieldResults(
        objectPositionStyle,
        { x: 50, y: 50 },
        {
          x: 500,
          y: "30",
        },
      ),
      { x: 50, y: 30 },
    );

    assert.deepEqual(
      applyFieldResults(heightStyle, "auto", { "": "nope; }" }),
      "auto",
    );
  });
});

describe("resolveStyleExpressions", () => {
  it("evaluates field expressions and keeps the fixed value as fallback", () => {
    const style = {
      height: [
        { value: { value: 1, unit: "rem" } },
        {
          value: "auto",
          expressions: { "": 'mediaIndex % 2 === 0 ? "16rem" : "12rem"' },
          breakpoint: ["md"],
        },
        { value: "auto", expressions: { "": "missing.value" } },
      ],
    };

    assert.deepEqual(resolveStyleExpressions(style, { mediaIndex: 2 }), {
      height: [
        { value: { value: 1, unit: "rem" } },
        { value: "auto", breakpoint: ["md"], fieldResults: { "": "16rem" } },
        { value: "auto" },
      ],
    });
  });

  it("strips expressions but keeps fixed values while data is pending", () => {
    const style = { padding: [{ value: {}, expressions: { top: "a" } }] };
    assert.deepEqual(stripStyleExpressions(style), {
      padding: [{ value: {} }],
    });
  });

  it("returns the same object when there are no expressions", () => {
    const style = { height: [{ value: "auto" }] };
    assert.equal(resolveStyleExpressions(style, {}), style);
  });

  it("applies per-field results onto the fixed value", () => {
    const fixed = {
      top: { value: 1, unit: "rem" },
      bottom: { value: 1, unit: "rem" },
    };

    const { padding } = resolveStyleExpressions(
      {
        padding: [
          {
            value: fixed,
            expressions: { top: "`${mediaIndex * 2}rem`", bottom: "nope.x" },
          },
        ],
      },
      { mediaIndex: 3 },
    );

    const results = getFieldResults(padding[0])!;
    assert.deepEqual(applyFieldResults(paddingStyle, fixed, results), {
      top: { value: 6, unit: "rem" },
      bottom: { value: 1, unit: "rem" },
    });
  });
});
