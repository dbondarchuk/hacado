import assert from "node:assert/strict";
import { test } from "node:test";
import {
  inlineTextValueSchema,
  richTextValueSchema,
} from "./text-value-schema";

test("validates inline strings and a single formatted paragraph", () => {
  assert.equal(inlineTextValueSchema.safeParse("Hello").success, true);
  assert.equal(
    inlineTextValueSchema.safeParse([
      {
        type: "paragraph",
        content: [{ text: "Hello", marks: { bold: true } }],
      },
    ]).success,
    true,
  );

  assert.equal(
    inlineTextValueSchema.safeParse([
      { type: "paragraph", content: [{ text: "link", url: "/page" }] },
    ]).success,
    false,
  );

  assert.equal(
    inlineTextValueSchema.safeParse([
      { type: "paragraph", content: [] },
      { type: "paragraph", content: [] },
    ]).success,
    false,
  );
});

test("validates nested body blocks with shared marks and links", () => {
  assert.equal(
    richTextValueSchema.safeParse([
      {
        type: "list",
        ordered: false,
        children: [
          {
            type: "listItem",
            children: [
              {
                type: "paragraph",
                content: [
                  { text: "Link", url: "/page", marks: { italic: true } },
                ],
              },
            ],
          },
        ],
      },
    ]).success,
    true,
  );

  assert.equal(
    richTextValueSchema.safeParse([
      { type: "list", children: [{ type: "unsupported" }] },
    ]).success,
    false,
  );
});
