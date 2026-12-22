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

test("converts legacy Plate text, links, quotes and nested lists", () => {
  const value = toBodyTextValue([
    {
      type: "p",
      children: [
        { text: "Hello ", bold: true },
        {
          type: "a",
          url: "https://example.com",
          children: [{ text: "world" }],
        },
      ],
    },
    { type: "blockquote", children: [{ text: "quoted" }] },
    {
      type: "ul",
      children: [
        {
          type: "li",
          children: [
            { type: "lic", children: [{ text: "one" }] },
            {
              type: "ol",
              children: [
                {
                  type: "li",
                  children: [{ type: "lic", children: [{ text: "two" }] }],
                },
              ],
            },
          ],
        },
      ],
    },
  ]);

  assert.equal(value[0]?.content?.[0]?.marks?.bold, true);
  assert.equal(value[0]?.content?.[1]?.url, "https://example.com");
  assert.equal(value[1]?.type, "quote");
  assert.equal(value[2]?.type, "list");
  assert.equal(bodyTextToString(value).includes("two"), true);
});

test("preserves a nested list inside a legacy list-item content node", () => {
  const value = toBodyTextValue([
    {
      type: "ol",
      children: [
        {
          type: "li",
          children: [
            {
              type: "lic",
              children: [
                { text: "First" },
                {
                  type: "ul",
                  children: [
                    {
                      type: "li",
                      children: [
                        {
                          type: "lic",
                          children: [{ text: "Nested", bold: true }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ]);

  assert.deepEqual(value, [
    {
      type: "list",
      ordered: true,
      children: [
        {
          type: "listItem",
          children: [
            { type: "paragraph", content: [{ text: "First" }] },
            {
              type: "list",
              ordered: false,
              children: [
                {
                  type: "listItem",
                  children: [
                    {
                      type: "paragraph",
                      content: [{ text: "Nested", marks: { bold: true } }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ]);
});

test("preserves inline code from Plate with other marks", () => {
  const value = toBodyTextValue([
    { type: "p", children: [{ text: "code", code: true, italic: true }] },
  ]);

  assert.equal(value[0].content?.[0].marks?.code, true);
  assert.equal(value[0].content?.[0].marks?.italic, true);
});

test("converts all six Plate heading levels", () => {
  const value = toBodyTextValue(
    Array.from({ length: 6 }, (_, index) => ({
      type: `h${index + 1}`,
      children: [{ text: `Heading ${index + 1}` }],
    })),
  );

  assert.deepEqual(
    value.map((block) => [block.type, block.level]),
    [
      ["heading", 1],
      ["heading", 2],
      ["heading", 3],
      ["heading", 4],
      ["heading", 5],
      ["heading", 6],
    ],
  );
});

test("keeps custom values and flattens unsupported Plate nodes to text", () => {
  const custom = [{ type: "paragraph" as const, content: [{ text: "new" }] }];
  assert.equal(toBodyTextValue(custom), custom);
  assert.equal(
    bodyTextToString([
      {
        type: "table",
        children: [
          {
            type: "tr",
            children: [{ type: "td", children: [{ text: "cell" }] }],
          },
        ],
      },
    ]),
    "cell",
  );
});

test("preserves Plate font units and numbered list metadata", () => {
  const value = toBodyTextValue([
    {
      type: "p",
      children: [{ text: "Styled", fontSize: "18px", fontWeight: "600" }],
    },
    {
      type: "ol",
      start: 4,
      listStyleType: "lower-alpha",
      children: [
        {
          type: "li",
          children: [{ type: "lic", children: [{ text: "Item" }] }],
        },
      ],
    },
  ]);

  assert.equal(value[0]?.content?.[0]?.marks?.fontSize, "18px");
  assert.equal(value[0]?.content?.[0]?.marks?.fontWeight, "600");
  assert.equal(value[1]?.start, 4);
  assert.equal(value[1]?.listStyleType, "lower-alpha");
});

test("groups adjacent Plate indent-list paragraphs", () => {
  const value = toBodyTextValue([
    {
      type: "p",
      listStyleType: "decimal",
      indent: 1,
      children: [{ text: "First" }],
    },
    {
      type: "p",
      listStyleType: "decimal",
      indent: 1,
      children: [{ text: "Second" }],
    },
  ]);

  assert.equal(value.length, 1);
  assert.equal(value[0]?.type, "list");
  assert.equal(value[0]?.children?.length, 2);
  assert.match(bodyTextToString(value), /First\nSecond/);
});

test("keeps text from Plate code lines and inline equations", () => {
  const value = toBodyTextValue([
    {
      type: "code_block",
      lang: "typescript",
      children: [
        { type: "code_line", children: [{ text: "one" }] },
        { type: "code_line", children: [{ text: "two" }] },
      ],
    },
    {
      type: "p",
      children: [
        { text: "Math: " },
        {
          type: "inline_equation",
          texExpression: "x^2",
          children: [{ text: "" }],
        },
      ],
    },
  ]);

  assert.equal(
    value[0]?.content?.map((leaf) => leaf.text).join(""),
    "one\ntwo",
  );

  assert.equal(value[0]?.language, "typescript");

  assert.equal(
    value[1]?.content?.map((leaf) => leaf.text).join(""),
    "Math: x^2",
  );

  assert.equal(value[1]?.content?.[1]?.kind, "equation");
});

test("keeps text-oriented Plate widgets in the custom value", () => {
  const value = toBodyTextValue([
    {
      type: "toggle",
      children: [{ type: "p", children: [{ text: "Hidden" }] }],
    },
    { type: "equation", texExpression: "a+b", children: [{ text: "" }] },
    {
      type: "p",
      children: [
        { type: "date", date: "2026-12-22", children: [{ text: "" }] },
      ],
    },
  ]);

  assert.equal(value[0]?.type, "toggle");
  assert.equal(value[1]?.type, "equation");
  assert.equal(value[2]?.content?.[0]?.kind, "date");
});

test("converts Plate images with captions and width while rejecting unsafe URLs", () => {
  const value = toBodyTextValue([
    {
      type: "img",
      url: "/assets/photo.png",
      width: 320,
      align: "left",
      caption: [{ children: [{ text: "Photo caption" }] }],
      children: [{ text: "" }],
    },
    { type: "img", url: "javascript:alert(1)", children: [{ text: "" }] },
  ]);

  assert.deepEqual(value, [
    {
      type: "image",
      src: "/assets/photo.png",
      width: 320,
      align: "left",
      caption: "Photo caption",
    },
  ]);

  assert.equal(bodyTextToString(value), "Photo caption");
});

test("converts legacy image nodes alongside custom paragraphs", () => {
  const value = toBodyTextValue([
    { type: "paragraph", content: [{ text: "Intro", marks: { bold: true } }] },
    { type: "image", url: "/assets/image.png", children: [{ text: "" }] },
  ]);

  assert.equal(value[0].content?.[0].marks?.bold, true);
  assert.equal(value[1].src, "/assets/image.png");
});

test("converts Plate tables with merged cells and dimensions", () => {
  const legacy = [
    {
      type: "table",
      colSizes: [130, 180],
      children: [
        {
          type: "tr",
          size: 42,
          children: [
            {
              type: "th",
              attributes: { colspan: 2 },
              background: "#fafafa",
              borders: { top: { size: 0 } },
              children: [
                { type: "p", children: [{ text: "Heading", bold: true }] },
              ],
            },
          ],
        },
        {
          type: "tr",
          children: [
            {
              type: "td",
              children: [{ type: "p", children: [{ text: "One" }] }],
            },
            {
              type: "td",
              children: [{ type: "p", children: [{ text: "Two" }] }],
            },
          ],
        },
      ],
    },
  ];

  const value = toBodyTextValue(legacy);
  assert.equal(value[0].type, "table");
  assert.deepEqual(value[0].colSizes, [130, 180]);
  const header = value[0].children?.[0].children?.[0];
  assert.equal(header?.colSpan, 2);
  assert.equal(header?.header, true);
  assert.equal(header?.background, "#fafafa");
  assert.deepEqual(header?.borders, { top: { size: 0 } });
  assert.equal(value[0].children?.[0].size, 42);
  assert.equal(bodyTextToString(value), "Heading\nOne\tTwo");
  assert.equal(toBodyTextValue(value), value);
});

test("preserves custom blocks alongside legacy tables", () => {
  const value = toBodyTextValue([
    { type: "heading", level: 3, content: [{ text: "Title" }] },
    {
      type: "table",
      children: [
        {
          type: "tr",
          children: [{ type: "td", children: [{ text: "Cell" }] }],
        },
      ],
    },
  ]);

  assert.equal(value[0].type, "heading");
  assert.equal(bodyTextToString(value), "Title\nCell");
});

test("converts multiple rich Plate blocks inside a table cell", () => {
  const value = toBodyTextValue([
    {
      type: "table",
      children: [
        {
          type: "tr",
          children: [
            {
              type: "td",
              children: [
                { type: "h2", children: [{ text: "Heading" }] },
                { type: "p", children: [{ text: "First" }] },
                { type: "p", children: [{ text: "Second" }] },
                {
                  type: "img",
                  url: "/assets/cell.png",
                  caption: [{ text: "Caption" }],
                  children: [{ text: "" }],
                },
              ],
            },
          ],
        },
      ],
    },
  ]);

  const blocks = value[0].children?.[0].children?.[0].children;
  assert.deepEqual(
    blocks?.map((block) => block.type),
    ["heading", "paragraph", "paragraph", "image"],
  );

  assert.equal(blocks?.[3].src, "/assets/cell.png");
  assert.equal(blocks?.[3].caption, "Caption");
});
