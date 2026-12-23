import assert from "node:assert/strict";
import { test } from "node:test";
import type { RichTextValue } from "../index";
import type { RichTextValue as ReaderRichTextValue } from "../reader";
import type { RichTextValue as StaticRichTextValue } from "../static";
import { bodyTextToString, toBodyTextValue } from "./body-text";
import { richTextToString } from "./rich-text-utils";

test("exposes the full rich text value and converts nested content to text", () => {
  const value: RichTextValue = [
    {
      type: "list",
      children: [
        {
          type: "listItem",
          children: [{ type: "paragraph", content: [{ text: "One" }] }],
        },
      ],
    },
    { type: "image", src: "/image.png", caption: "Photo" },
  ];

  const readerValue: ReaderRichTextValue = value;
  const staticValue: StaticRichTextValue = readerValue;
  assert.equal(richTextToString(staticValue), "One\nPhoto");
  assert.equal(
    richTextToString([{ type: "paragraph", content: [{ text: "Hello" }] }]),
    "Hello",
  );
});

test("rejects Plate values and preserves current rich text", () => {
  const current = [
    { type: "paragraph", content: [{ text: "Hello", marks: { bold: true } }] },
  ] as RichTextValue;

  assert.equal(toBodyTextValue(current), current);
  assert.equal(bodyTextToString(current), "Hello");
  assert.deepEqual(
    toBodyTextValue([{ type: "p", children: [{ text: "old" }] }]),
    [{ type: "paragraph", content: [{ text: "" }] }],
  );
});
