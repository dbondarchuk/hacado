import assert from "node:assert/strict";
import { test } from "node:test";
import { toolbarLayoutGroups } from "./toolbar-feature-layout";
import {
  avoidFixedToolbar,
  clampToolbarOffset,
  fitToolbarItems,
} from "./toolbar-layout";

const groups = [
  {
    gap: 2,
    separator: 10,
    items: [
      { key: "a", width: 30 },
      { key: "b", width: 40 },
    ],
  },
  {
    gap: 2,
    separator: 10,
    items: [
      { key: "c", width: 50 },
      { key: "d", width: 20 },
    ],
  },
];

test("moves the trailing controls into overflow as space shrinks", () => {
  assert.deepEqual(fitToolbarItems(groups, 40, 2, 208), {
    hidden: [],
    width: 208,
  });

  assert.deepEqual(fitToolbarItems(groups, 40, 2, 186), {
    hidden: ["d"],
    width: 186,
  });

  assert.deepEqual(fitToolbarItems(groups, 40, 2, 130), {
    hidden: ["c", "d"],
    width: 124,
  });

  assert.deepEqual(fitToolbarItems(groups, 40, 2, 45), {
    hidden: ["a", "b", "c", "d"],
    width: 40,
  });
});

test("keeps the toolbar inside either viewport edge", () => {
  assert.equal(clampToolbarOffset(30, 200, 0, 320), 78);
  assert.equal(clampToolbarOffset(290, 200, 0, 320), -78);
  assert.equal(clampToolbarOffset(160, 200, 0, 320), 0);
  assert.equal(clampToolbarOffset(130, 100, 100, 320), 28);
});

test("places the selection toolbar clear of the fixed toolbar", () => {
  const input = {
    top: 94,
    left: 8,
    width: 640,
    height: 38,
    belowTop: 165,
    minTop: 8,
    maxTop: 760,
    fixed: { top: 100, bottom: 137, left: 142, right: 1258 },
  };

  assert.equal(avoidFixedToolbar(input), 165);
  assert.equal(avoidFixedToolbar({ ...input, top: 160 }), 160);
  assert.equal(avoidFixedToolbar({ ...input, left: 1300 }), 94);
  assert.equal(avoidFixedToolbar({ ...input, maxTop: 150 }), 58);
});

test("selects toolbar features for inline, multiline, and caret modes", () => {
  const items = (inline: boolean, caretToolbar: boolean, blockType: string) =>
    toolbarLayoutGroups({ inline, caretToolbar, blockType }).flatMap(
      (group) => group.items,
    );

  const inlineItems = items(true, false, "p");
  assert.ok(inlineItems.includes("fontSize"));
  assert.ok(inlineItems.includes("inlineCode"));
  assert.ok(!inlineItems.includes("paragraph"));
  assert.ok(!inlineItems.includes("alignment"));

  const multilineItems = items(false, false, "p");
  assert.ok(multilineItems.includes("paragraph"));
  assert.ok(multilineItems.includes("link"));
  assert.ok(!multilineItems.includes("listStyle"));

  const caretItems = items(false, true, "ul");
  assert.ok(caretItems.includes("paragraph"));
  assert.ok(caretItems.includes("listStyle"));
  assert.ok(caretItems.includes("alignment"));
  assert.ok(caretItems.includes("bold"));
  assert.ok(!caretItems.includes("fontSize"));
  assert.ok(caretItems.includes("inlineCode"));
  assert.ok(!caretItems.includes("link"));

  const codeItems = items(false, true, "pre");
  assert.ok(codeItems.includes("paragraph"));
  assert.ok(!codeItems.includes("listStyle"));
});

test("limits the Markdown toolbar to representable formatting", () => {
  const items = (markdownTableCell = false, caretToolbar = false) =>
    toolbarLayoutGroups({
      inline: false,
      caretToolbar,
      blockType: "ul",
      variant: "markdown",
      markdownTableCell,
    }).flatMap((group) => group.items);

  for (const key of [
    "bold",
    "italic",
    "inlineCode",
    "paragraph",
    "image",
    "link",
  ]) {
    assert.ok(items().includes(key), key);
  }

  for (const key of [
    "underline",
    "fontSize",
    "fontFamily",
    "fontWeight",
    "textColor",
    "highlightColor",
    "alignment",
    "table",
    "listStyle",
  ]) {
    assert.ok(!items().includes(key), key);
  }

  assert.ok(!items(true, true).includes("paragraph"));
  assert.ok(items(true, true).includes("bold"));
  assert.ok(
    toolbarLayoutGroups({ inline: false, caretToolbar: true, blockType: "ul" })
      .flatMap((group) => group.items)
      .includes("listStyle"),
  );
});
