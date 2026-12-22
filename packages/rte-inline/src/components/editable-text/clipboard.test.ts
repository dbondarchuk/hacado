import assert from "node:assert/strict";
import { test } from "node:test";
import type { BodyBlock } from "../../lib/body-text";
import { clipboardInline, clipboardMarkdownCell } from "./clipboard";

test("flattens unsupported blocks for a Markdown table cell while keeping links and images", () => {
  const input: BodyBlock[] = [
    { type: "heading", level: 1, content: [{ text: "Heading" }] },
    {
      type: "list",
      children: [
        {
          type: "listItem",
          children: [
            {
              type: "paragraph",
              content: [{ text: "link", url: "/page", marks: { bold: true } }],
            },
          ],
        },
      ],
    },
    { type: "image", src: "/image.png", alt: "Image" },
    { type: "code", content: [{ text: "line 1\nline 2" }] },
  ];

  const blocks = clipboardMarkdownCell(input);
  assert.deepEqual(
    blocks.map((block) => block.type),
    ["paragraph", "image", "paragraph"],
  );

  assert.equal(blocks[0].content?.find((leaf) => leaf.url)?.url, "/page");
  assert.equal(blocks[0].content?.find((leaf) => leaf.url)?.marks?.bold, true);
  assert.equal(blocks[1].src, "/image.png");
  assert.equal(blocks[2].content?.[0].text, "line 1 line 2");
  assert.equal(blocks[2].content?.[0].marks?.code, true);
});

test("flattens Markdown to a single line without links for the inline editor", () => {
  const value = clipboardInline([
    {
      type: "paragraph",
      content: [
        { text: "Link", url: "/page", marks: { bold: true } },
        { text: "\n", break: true },
        { text: "next" },
      ],
    },
  ]);

  assert.equal(value.map((leaf) => leaf.text).join(""), "Link next");
  assert.equal(value[0].marks?.bold, true);
  assert.equal(value[0].url, undefined);
});
