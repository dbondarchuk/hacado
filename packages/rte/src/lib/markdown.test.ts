import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyTextToString, safeImageUrl, safeLinkUrl } from "./body-text";
import {
  bodyTextToMarkdown,
  containsMarkdownSyntax,
  markdownToBodyText,
} from "./markdown";

test("imports and exports common and GFM Markdown", () => {
  const source = [
    "# Heading",
    "",
    '**bold** *italic* ~~struck~~ `code` [link](https://example.com "Title")',
    "",
    "> Quote",
    ">",
    "> - nested",
    "",
    "3. one",
    "4. two",
    "",
    "```typescript",
    "const x = 1;",
    "```",
    "",
    "---",
    "",
    '![Alt](images/photo.png "Photo")',
    "",
    "| Left | Right |",
    "| :--- | ---: |",
    "| a | **b** |",
  ].join("\n");

  const value = markdownToBodyText(source);
  assert.deepEqual(
    value.map((block) => block.type),
    ["heading", "paragraph", "quote", "list", "code", "rule", "image", "table"],
  );

  assert.equal(value[3].start, 3);
  assert.equal(value[4].language, "typescript");
  assert.equal(value[6].src, "images/photo.png");
  assert.equal(value[6].title, "Photo");
  assert.equal(value[7].children?.[0].children?.[1].align, "right");
  const result = bodyTextToMarkdown(value);
  assert.equal(bodyTextToMarkdown(markdownToBodyText(result)), result);
  assert.match(result, /\*\*bold\*\*/);
  assert.match(result, /~~struck~~/);
  assert.match(result, /\[link\]\(https:\/\/example\.com "Title"\)/);
  assert.match(result, /!\[Alt\]\(images\/photo\.png "Photo"\)/);
});

test("preserves literal text, references, breaks, and task markers", () => {
  const source = [
    "Literal \\*asterisks\\* and [reference][ref]",
    "second line",
    "",
    "- [x] Done",
    "- [ ] Pending",
    "",
    '[ref]: /page "Page"',
  ].join("\n");

  const value = markdownToBodyText(source);
  assert.equal(value[0].content?.find((leaf) => leaf.url)?.title, "Page");
  assert.equal(
    value[0].content?.some((leaf) => leaf.break),
    true,
  );

  assert.equal(value[1].children?.[0].checked, true);
  assert.equal(value[1].children?.[1].checked, false);
  const result = bodyTextToMarkdown(value);
  assert.equal(bodyTextToMarkdown(markdownToBodyText(result)), result);
  assert.match(result, /\[x\] Done/i);
  assert.match(result, /\[ \] Pending/);
  assert.match(
    bodyTextToString(markdownToBodyText(result)),
    /Literal \*asterisks\*/,
  );
});

test("serializes text safely and preserves table cell content", () => {
  const value = [
    {
      type: "paragraph",
      content: [{ text: "# not a heading * literal [text]" }],
    },
    {
      type: "table",
      children: [
        {
          type: "tableRow",
          children: [
            {
              type: "tableCell",
              children: [{ type: "paragraph", content: [{ text: "a | b" }] }],
            },
            {
              type: "tableCell",
              children: [{ type: "paragraph", content: [{ text: "other" }] }],
            },
          ],
        },
      ],
    },
  ];

  const result = bodyTextToMarkdown(value);
  const restored = markdownToBodyText(result);
  assert.equal(restored[0].type, "paragraph");
  assert.equal(
    restored[0].content?.map((leaf) => leaf.text).join(""),
    "# not a heading * literal [text]",
  );

  assert.match(bodyTextToString(restored), /a \| b/);
  assert.match(bodyTextToString(restored), /other/);
});

test("detects Markdown without treating ordinary text as markup", () => {
  for (const text of [
    "# heading",
    "**bold**",
    "- item",
    "[link](https://example.com)",
    "```js\ncode\n```",
    "| a | b |\n| - | - |\n| 1 | 2 |",
  ]) {
    assert.equal(containsMarkdownSyntax(text), true, text);
  }

  for (const text of ["hello world", "a plain\nline", "2 * 3 = 6"]) {
    assert.equal(containsMarkdownSyntax(text), false, text);
  }
});

test("preserves relative URLs and rejects unsafe schemes", () => {
  for (const url of [
    "/image.png",
    "images/photo.png",
    "../photo.png",
    "https://example.com/a.png",
  ]) {
    assert.equal(safeImageUrl(url), true, url);
  }

  for (const url of [
    "javascript:alert(1)",
    "data:text/html,foo",
    "//example.com/a",
    "java\nscript:alert(1)",
  ]) {
    assert.equal(safeImageUrl(url), false, url);
  }

  assert.equal(safeLinkUrl("relative/page"), true);
  assert.equal(safeLinkUrl("mailto:test@example.com"), true);
  assert.equal(safeLinkUrl("javascript:alert(1)"), false);
  const value = markdownToBodyText(
    "[unsafe](javascript:alert(1)) ![bad](javascript:alert(1))",
  );

  assert.equal(
    value[0].content?.some((leaf) => leaf.url),
    false,
  );

  assert.equal(
    value.some((block) => block.type === "image"),
    false,
  );
});

test("keeps whitespace and formatted text readable in Markdown", () => {
  const original = [
    {
      type: "paragraph",
      content: [
        { text: " before " },
        { text: " bold ", marks: { bold: true } },
        { text: " after" },
      ],
    },
  ];

  const markdown = bodyTextToMarkdown(original);
  const result = markdownToBodyText(markdown);
  assert.equal(bodyTextToString(result), " before  bold  after");
  assert.equal(
    result[0].content?.find((leaf) => leaf.text === "bold")?.marks?.bold,
    true,
  );
});

test("does not mistake literal angle brackets for Markdown", () => {
  assert.equal(containsMarkdownSyntax("#include <stdio.h>"), false);
  assert.equal(containsMarkdownSyntax("\\*literal\\*"), true);
  assert.equal(
    bodyTextToString(markdownToBodyText("\\*literal\\*")),
    "*literal*",
  );

  assert.equal(containsMarkdownSyntax("use <Widget> here"), false);
  assert.equal(containsMarkdownSyntax("first<br>second"), true);
  assert.equal(
    bodyTextToString(markdownToBodyText("first<br>second")),
    "first\nsecond",
  );
});

test("preserves fenced code metadata", () => {
  const value = markdownToBodyText('```ts title="file.ts"\nconst x = 1;\n```');
  assert.equal(value[0].codeMeta, 'title="file.ts"');
  assert.match(bodyTextToMarkdown(value), /```ts title="file\.ts"/);
});

test("does not emit a literal backslash for a trailing line break", () => {
  const value = [
    {
      type: "paragraph",
      content: [{ text: "hello" }, { text: "\n", break: true }],
    },
  ];

  assert.equal(bodyTextToMarkdown(value), "hello");
  assert.equal(
    bodyTextToString(markdownToBodyText(bodyTextToMarkdown(value))),
    "hello",
  );
});

test("preserves an ordered list starting at zero", () => {
  const value = markdownToBodyText("0. zero\n1. one");
  assert.equal(value[0].start, 0);
  assert.match(bodyTextToMarkdown(value), /^0\. zero/m);
});

test("round-trips a linked image and both titles", () => {
  const value = markdownToBodyText(
    '[![Alt](/image.png "Image title")](/page "Link title")',
  );

  assert.equal(value[0].type, "image");
  assert.equal(value[0].src, "/image.png");
  assert.equal(value[0].title, "Image title");
  assert.equal(value[0].linkUrl, "/page");
  assert.equal(value[0].linkTitle, "Link title");
  const output = bodyTextToMarkdown(value);
  assert.match(
    output,
    /\[!\[Alt\]\(\/image\.png "Image title"\)\]\(\/page "Link title"\)/,
  );

  assert.deepEqual(markdownToBodyText(output), value);
});

test("does not export unsafe image or link targets", () => {
  const output = bodyTextToMarkdown([
    { type: "image", src: "javascript:alert(1)", alt: "Unsafe image" },
    {
      type: "paragraph",
      content: [{ text: "Unsafe link", url: "javascript:alert(1)" }],
    },
  ]);

  assert.doesNotMatch(output, /javascript:/i);
  assert.match(output, /Unsafe image/);
  assert.match(output, /Unsafe link/);
});
