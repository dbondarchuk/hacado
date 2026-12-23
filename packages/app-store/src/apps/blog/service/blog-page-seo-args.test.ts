import assert from "node:assert/strict";
import test from "node:test";
import { blogPostContentDescription } from "./blog-page-seo-args";

test("uses the first three non-empty text lines from rich blocks", () => {
  const content = [
    { type: "image", src: "/image.png" },
    { type: "heading", level: 2, content: [{ text: "  Heading  " }] },
    {
      type: "quote",
      children: [{ type: "paragraph", content: [{ text: "Quoted text" }] }],
    },
    {
      type: "list",
      children: [
        {
          type: "listItem",
          children: [
            { type: "paragraph", content: [{ text: " First   item " }] },
          ],
        },
        {
          type: "listItem",
          children: [{ type: "paragraph", content: [{ text: "Second item" }] }],
        },
      ],
    },
    { type: "paragraph", content: [{ text: "Later" }] },
  ];

  assert.equal(
    blogPostContentDescription(content),
    "Heading Quoted text First item",
  );

  assert.equal(blogPostContentDescription(content, 2), "Heading Quoted text");
  assert.equal(blogPostContentDescription(content, 0), "");
});

test("handles plain text and empty values", () => {
  assert.equal(
    blogPostContentDescription("One\n\nTwo\nThree\nFour"),
    "One Two Three",
  );

  assert.equal(blogPostContentDescription(undefined), "");
});
