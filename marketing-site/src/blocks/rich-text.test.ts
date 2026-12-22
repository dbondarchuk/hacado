import assert from "node:assert/strict";
import test from "node:test";
import { buildFooter, buildHeaders, buildPages } from "../pages";

test("generated marketing pages and chrome use rich text values", () => {
  let checked = 0;
  const blockTypes = new Set([
    "paragraph",
    "heading",
    "quote",
    "list",
    "listItem",
    "code",
    "image",
    "table",
    "tableRow",
    "tableCell",
    "rule",
  ]);
  function checkTextBlocks(blocks: any[]) {
    for (const block of blocks) {
      assert.ok(blockTypes.has(block.type));
      if (["paragraph", "heading", "code"].includes(block.type))
        assert.ok(Array.isArray(block.content));
      if (block.content)
        assert.ok(
          block.content.every((run: any) => typeof run.text === "string"),
        );
      if (block.children) checkTextBlocks(block.children);
    }
  }
  function visit(value: unknown) {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== "object") return;
    const item = value as Record<string, any>;
    if (item.type === "Text" && item.data) {
      const blocks = item.data.props?.value;
      assert.ok(Array.isArray(blocks));
      checkTextBlocks(blocks);
      checked++;
    }
    Object.values(item).forEach(visit);
  }
  visit([buildPages(), buildHeaders(), buildFooter()]);
  assert.ok(checked > 100);
});
