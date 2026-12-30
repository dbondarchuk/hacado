import { deepStrictEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { normalizeHeaderPayload } from "./header-agent-normalize";

test("the header specialist preserves valid menu appearance and all new header settings", () => {
  const menu = [
    {
      type: "button",
      url: "/book",
      label: "Book",
      variant: "secondary",
      size: "sm",
      className: "rounded-full",
      showOnMobileHeader: true,
      scrolled: { variant: "outline" },
      mobile: { size: "icon" },
    },
    { type: "icon", url: "/contact", label: "Contact", icon: "phone" },
    { type: "spacer" },
  ];

  const input = {
    name: "Main header",
    menu,
    position: "fixed",
    allowContentAbove: true,
    useCustomWidth: true,
    width: { base: { value: 90, unit: "%" } },
    scrolled: { borderRadius: "xl" },
    mobile: { width: { base: { value: 95, unit: "%" } } },
    collapseMenuOnOverflow: true,
    collapsedMenuBehavior: "more",
    useCustomMenuButton: true,
    menuButton: { variant: "outline", mobile: { size: "icon" } },
    logoNameFontWeight: "semibold",
    customLogoText: "Brand",
  };

  const normalized = normalizeHeaderPayload(input);
  deepStrictEqual(normalized.menu, menu);
  for (const key of [
    "allowContentAbove",
    "useCustomWidth",
    "width",
    "scrolled",
    "mobile",
    "collapseMenuOnOverflow",
    "collapsedMenuBehavior",
    "useCustomMenuButton",
    "menuButton",
    "logoNameFontWeight",
    "customLogoText",
  ] as const) {
    deepStrictEqual(normalized[key], input[key], key);
  }

  equal(normalized.position, "fixed");
});

test("an intentionally empty menu is not replaced with generated links", () => {
  deepStrictEqual(
    normalizeHeaderPayload({ name: "Header", menu: [] }).menu,
    [],
  );
});
