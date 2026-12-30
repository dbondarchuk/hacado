import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import { applyPageHeaderFormProposal } from "./form-proposal";

test("form proposals merge widths and appearance overrides and replace menu arrays", () => {
  const draft: Record<string, any> = {
    width: {
      base: { value: 900, unit: "px" },
      xl: { value: 1200, unit: "px" },
    },
    mobile: { scrolled: { topOffset: 10, borderRadius: "lg" } },
    menuButton: { variant: "outline", mobile: { size: "icon" } },
    menu: [{ label: "Old" }],
  };

  const form = {
    getValue: (key: string) => draft[key],
    setValue: (path: string, value: unknown) => {
      const parts = path.split(".");
      let target = draft;
      for (const key of parts.slice(0, -1)) target = target[key] ??= {};
      target[parts[parts.length - 1]] = value;
    },
  };

  applyPageHeaderFormProposal(
    form,
    {
      position: "sticky",
      useCustomWidth: true,
      width: { base: { value: 850, unit: "px" } },
      mobile: { scrolled: { topOffset: 20 } },
      menuButton: { mobile: { variant: "ghost" } },
      menu: [{ label: "New" }],
    },
    ["mobile.scrolled.borderRadius"],
  );

  deepStrictEqual(draft.width, {
    base: { value: 850, unit: "px" },
    xl: { value: 1200, unit: "px" },
  });

  deepStrictEqual(draft.menuButton, {
    variant: "outline",
    mobile: { size: "icon", variant: "ghost" },
  });

  deepStrictEqual(draft.menu, [{ label: "New" }]);
  equal(draft.mobile.scrolled.topOffset, 20);
  equal(draft.mobile.scrolled.borderRadius, undefined);
  equal(draft.sticky, true);
  equal(draft.useCustomWidth, true);
});

test("invalid reset paths are rejected before the form changes", () => {
  let writes = 0;
  throws(() =>
    applyPageHeaderFormProposal(
      {
        getValue: () => undefined,
        setValue: () => {
          writes++;
        },
      },
      { name: "Changed" },
      ["__proto__.polluted"],
    ),
  );

  equal(writes, 0);
});

test("explicit sticky values are retained when a proposal also sets position", () => {
  for (const [position, sticky] of [
    ["sticky", false],
    ["fixed", true],
  ] as const) {
    const draft: Record<string, unknown> = {};
    applyPageHeaderFormProposal(
      {
        getValue: (key) => draft[key],
        setValue: (key, value) => {
          draft[key] = value;
        },
      },
      { position, sticky },
    );

    equal(draft.position, position);
    equal(draft.sticky, sticky);
  }
});

test("position derives the legacy sticky value only when it is omitted", () => {
  for (const [position, sticky] of [
    ["sticky", true],
    ["fixed", false],
    ["static", false],
  ] as const) {
    const draft: Record<string, unknown> = {};
    applyPageHeaderFormProposal(
      {
        getValue: (key) => draft[key],
        setValue: (key, value) => {
          draft[key] = value;
        },
      },
      { position },
    );

    equal(draft.sticky, sticky);
  }
});
