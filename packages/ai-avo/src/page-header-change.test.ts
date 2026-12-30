import { deepStrictEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { createAvoJobTools } from "./job-tools";
import {
  isPageHeaderResetField,
  mergePageHeaderPatch,
  PAGE_HEADER_STYLE_NOTES,
  resetPageHeaderFields,
} from "./page-header-change";
import { getProposalSchemas } from "./proposal-schemas";

test("header patches merge nested styles and replace arrays without mutating the draft", () => {
  const original = {
    width: {
      base: { value: 900, unit: "px" },
      xl: { value: 1200, unit: "px" },
    },
    mobile: {
      width: { base: { value: 90, unit: "%" } },
      scrolled: { topOffset: 12, borderRadius: "lg" },
    },
    menu: [{ label: "Old" }],
  };

  const patch = {
    width: { base: { value: 800 } },
    mobile: { scrolled: { topOffset: 16 } },
    menu: [{ label: "New" }],
  };

  const result = mergePageHeaderPatch(original, patch);
  deepStrictEqual(result, {
    width: {
      base: { value: 800, unit: "px" },
      xl: { value: 1200, unit: "px" },
    },
    mobile: {
      width: { base: { value: 90, unit: "%" } },
      scrolled: { topOffset: 16, borderRadius: "lg" },
    },
    menu: [{ label: "New" }],
  });

  equal(original.width.base.value, 900);
});

test("reset paths remove only the selected overrides, including explicit null", () => {
  const original = {
    mobile: { scrolled: { topOffset: 10, borderRadius: "full" } },
    menuButton: { mobile: { scrolled: { textColor: null, size: "sm" } } },
  };

  const result = resetPageHeaderFields(original, [
    "mobile.scrolled.topOffset",
    "menuButton.mobile.scrolled.textColor",
  ]);

  deepStrictEqual(result, {
    mobile: { scrolled: { borderRadius: "full" } },
    menuButton: { mobile: { scrolled: { size: "sm" } } },
  });

  equal(original.mobile.scrolled.topOffset, 10);
  equal(isPageHeaderResetField("mobile.__proto__.polluted"), false);
  equal(isPageHeaderResetField("mobile.scrolled.topOffset"), true);
});

test("header guidance documents units, inheritance, menu behaviors, and the pinned item", () => {
  const notes = PAGE_HEADER_STYLE_NOTES.join(" ");
  for (const phrase of [
    "useCustomWidth",
    "1024px",
    "1280px",
    "showOnMobileHeader",
    "collapsedMenuBehavior",
    "useCustomMenuButton",
    "allowContentAbove",
    "resetFields",
  ]) {
    equal(notes.includes(phrase), true, phrase);
  }
});

test("the proposal schema exposes guidance and supported reset paths", () => {
  const bundle = getProposalSchemas({
    kind: "generic",
    actions: ["pageHeaderChange"],
  }).schemas[0];

  equal(bundle.id, "generic.pageHeaderChange");
  equal(
    bundle.notes?.some((note) => note.includes("showOnMobileHeader")),
    true,
  );

  const schema = bundle.schema as {
    properties: { resetFields: { items: { enum: string[] } } };
  };

  equal(
    schema.properties.resetFields.items.enum.includes(
      "menuButton.mobile.scrolled.variant",
    ),
    true,
  );
});

test("the header JSON schema exposes field descriptions to Avo", () => {
  const bundle = getProposalSchemas({
    kind: "generic",
    actions: ["pageHeaderChange"],
  }).schemas[0];

  const schema = bundle.additionalSchemas?.pageHeader.schema as {
    properties: Record<string, { description?: string }>;
  };

  equal(
    schema.properties.useCustomWidth.description?.includes("outer width"),
    true,
  );

  equal(
    schema.properties.fullWidthContent.description?.includes(
      "inner header content",
    ),
    true,
  );

  equal(
    schema.properties.scrolled.description?.includes("sticky header is stuck"),
    true,
  );
});

test("the proposal tool retains valid reset paths and rejects unknown paths", async () => {
  const tool = createAvoJobTools({} as never, {} as never, {} as never).find(
    (item) => item.definition.name === "avo_proposePageHeaderChange",
  );

  if (!tool) throw new Error("Header proposal tool missing");

  const result = (await tool.execute({
    title: "Reset offset",
    payload: {
      pageHeaderAction: "update",
      headerId: "header",
      data: {},
      merge: true,
      resetFields: ["mobile.topOffset"],
    },
  })) as { proposal: { payload: Record<string, unknown> } };

  deepStrictEqual(result.proposal.payload.resetFields, ["mobile.topOffset"]);
  const invalid = (await tool.execute({
    title: "Invalid",
    payload: {
      pageHeaderAction: "update",
      headerId: "header",
      data: {},
      resetFields: ["__proto__.polluted"],
    },
  })) as { error?: string };

  equal(invalid.error, "resetFields contains an unsupported header field");
});
