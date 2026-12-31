import {
  pageHeaderSchema,
  type PageHeaderUpdateModel,
} from "@hacado/types/pages";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  headerContentPadX,
  resolveHeaderMenuButtonStyle,
  resolveHeaderStyle,
  resolveHeaderWidth,
} from "./resolve-style";

const config: PageHeaderUpdateModel = {
  name: "Header",
  menu: [],
  position: "sticky",
  useCustomWidth: true,
  width: {
    base: { value: 100, unit: "%" },

    xl: { value: 1200, unit: "px" },
  },
  topOffset: 0,
  scrolled: {
    width: { base: { value: 90, unit: "%" }, xl: { value: 1000, unit: "px" } },
    topOffset: 16,
  },
  mobile: { width: { base: { value: 95, unit: "%" } } },
};

test("header widths cascade across breakpoints and appearance states", () => {
  assert.equal(resolveHeaderWidth(config, 500, false, false), "100%");
  assert.equal(resolveHeaderWidth(config, 1024, false, false), "100%");
  assert.equal(resolveHeaderWidth(config, 1300, false, false), "1200px");
  assert.equal(resolveHeaderWidth(config, 1300, true, false), "1000px");
  assert.equal(resolveHeaderWidth(config, 500, true, true), "95%");
  assert.equal(
    resolveHeaderWidth(
      {
        ...config,
        mobile: { scrolled: { width: { base: { value: 80, unit: "%" } } } },
      },
      500,
      true,
      true,
    ),
    "80%",
  );
});

test("top offsets inherit and allow zero as an override", () => {
  assert.equal(resolveHeaderStyle(config, true, false).topOffset, 16);
  assert.equal(
    resolveHeaderStyle({ ...config, mobile: { topOffset: 0 } }, true, true)
      .topOffset,
    0,
  );

  assert.equal(
    resolveHeaderStyle(
      { ...config, mobile: { scrolled: { topOffset: 8 } } },
      true,
      true,
    ).topOffset,
    8,
  );
});

test("custom width switch preserves values and controls whether they apply", () => {
  assert.equal(
    resolveHeaderWidth({ ...config, useCustomWidth: false }, 800, false, false),
    undefined,
  );

  assert.equal(
    resolveHeaderWidth({ ...config, useCustomWidth: true }, 1300, false, false),
    "1200px",
  );

  assert.equal(
    resolveHeaderWidth(
      { ...config, useCustomWidth: undefined },
      800,
      false,
      false,
    ),
    undefined,
  );
});

test("width values are bounded by their unit", () => {
  assert.equal(
    pageHeaderSchema.safeParse({
      ...config,
      width: { base: { value: 100, unit: "%" } },
    }).success,
    true,
  );

  assert.equal(
    pageHeaderSchema.safeParse({
      ...config,
      width: { base: { value: 101, unit: "%" } },
    }).success,
    false,
  );

  assert.equal(
    pageHeaderSchema.safeParse({
      ...config,
      width: { base: { value: -1, unit: "px" } },
    }).success,
    false,
  );

  assert.equal(
    pageHeaderSchema.safeParse({
      ...config,
      width: { base: { value: 10001, unit: "px" } },
    }).success,
    false,
  );
});

test("content padding grows with the corner radius", () => {
  assert.equal(headerContentPadX(undefined), "1rem");
  assert.equal(headerContentPadX("none"), "1rem");
  assert.equal(headerContentPadX("xl"), "max(1rem, 0.75rem)");
  assert.equal(headerContentPadX("3xl"), "max(1rem, 1.5rem)");
  assert.equal(headerContentPadX("full"), "max(1rem, 2.25rem)");
});

test("corner radius inherits and can be explicitly switched off", () => {
  const withRadius: PageHeaderUpdateModel = {
    ...config,
    borderRadius: "xl",
    scrolled: { borderRadius: "none" },
    mobile: { borderRadius: "full", scrolled: { borderRadius: "sm" } },
  };

  assert.equal(resolveHeaderStyle(withRadius, false, false).borderRadius, "xl");
  assert.equal(
    resolveHeaderStyle(withRadius, true, false).borderRadius,
    "none",
  );

  assert.equal(
    resolveHeaderStyle(withRadius, false, true).borderRadius,
    "full",
  );

  assert.equal(resolveHeaderStyle(withRadius, true, true).borderRadius, "sm");
  assert.equal(
    resolveHeaderStyle({ ...withRadius, mobile: {} }, true, true).borderRadius,
    "none",
  );
});

test("menu button appearance inherits across desktop, mobile, and scrolled states", () => {
  const styled: PageHeaderUpdateModel = {
    ...config,
    menuButton: {
      variant: "outline",
      size: "sm",
      textColor: "primary",
      scrolled: { variant: "primary" },
      mobile: {
        size: "icon",
        scrolled: { variant: "ghost", className: "rounded-full" },
      },
    },
  };

  assert.equal(
    resolveHeaderMenuButtonStyle(styled, false, false).variant,
    "outline",
  );

  assert.equal(
    resolveHeaderMenuButtonStyle(styled, true, false).variant,
    "primary",
  );

  assert.equal(
    resolveHeaderMenuButtonStyle(styled, true, true).variant,
    "ghost",
  );

  assert.equal(resolveHeaderMenuButtonStyle(styled, true, true).size, "icon");
  assert.equal(
    resolveHeaderMenuButtonStyle(styled, true, true).className,
    "rounded-full",
  );

  assert.equal(
    resolveHeaderMenuButtonStyle(styled, false, true).textColor,
    "primary",
  );
});

test("the custom menu button switch can disable and restore saved styles", () => {
  const styled: PageHeaderUpdateModel = {
    ...config,
    useCustomMenuButton: true,
    menuButton: { variant: "secondary", scrolled: { size: "lg" } },
  };

  assert.equal(
    resolveHeaderMenuButtonStyle(styled, true, false).variant,
    "secondary",
  );

  assert.equal(resolveHeaderMenuButtonStyle(styled, true, false).size, "lg");
  assert.equal(
    resolveHeaderMenuButtonStyle(
      { ...styled, useCustomMenuButton: false },
      true,
      false,
    ).variant,
    undefined,
  );

  assert.equal(
    resolveHeaderMenuButtonStyle(
      { ...styled, useCustomMenuButton: false },
      true,
      false,
    ).size,
    undefined,
  );

  assert.equal(
    resolveHeaderMenuButtonStyle(
      { ...styled, useCustomMenuButton: undefined },
      true,
      false,
    ).variant,
    "secondary",
  );
});
