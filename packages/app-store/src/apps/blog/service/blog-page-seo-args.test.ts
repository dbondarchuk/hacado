import type { ConnectedAppData } from "@hacado/types/apps";
import assert from "node:assert/strict";
import test from "node:test";
import {
  blogPostContentDescription,
  blogPostMetaDescription,
  provideBlogPageSeoDemoArguments,
} from "./blog-page-seo-args";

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

test("limits meta descriptions at word boundaries, including long words and Unicode", () => {
  assert.equal(
    blogPostMetaDescription("Short description"),
    "Short description",
  );

  assert.equal(
    blogPostMetaDescription(`${"a".repeat(145)} hello world`),
    "a".repeat(145),
  );

  assert.equal(
    blogPostMetaDescription(`${"a".repeat(150)} next`),
    "a".repeat(150),
  );

  assert.equal(blogPostMetaDescription("a".repeat(160)), "a".repeat(150));
  assert.equal(
    Array.from(blogPostMetaDescription("😀".repeat(160))).length,
    150,
  );
});

test("exposes the blog SEO variables as examples only for connected apps", () => {
  const app = { status: "connected" } as ConnectedAppData;
  const args = provideBlogPageSeoDemoArguments(app);

  assert.deepEqual(Object.keys(args!).sort(), [
    "featuredImage",
    "postAuthor",
    "postDescription",
    "postFeaturedImage",
    "postMetaDescription",
    "postSlug",
    "postTags",
    "postTitle",
  ]);

  assert.ok(args?.postTitle);
  assert.ok(args?.postDescription);
  assert.equal(
    args?.postMetaDescription,
    blogPostMetaDescription(args!.postDescription as string),
  );

  assert.equal(
    provideBlogPageSeoDemoArguments({ ...app, status: "failed" }),
    undefined,
  );
});
