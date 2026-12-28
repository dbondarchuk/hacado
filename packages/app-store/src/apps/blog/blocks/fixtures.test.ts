import { richTextValueSchema } from "@hacado/rte/schema";
import assert from "node:assert/strict";
import test from "node:test";
import { blogPostsListFixtures } from "./fixtures";
import { getShortPostContent } from "./post-content/get-short-post-content";

test("blog preview fixtures contain renderable rich text and excerpts", () => {
  for (const post of blogPostsListFixtures) {
    assert.equal(
      richTextValueSchema.safeParse(post.content).success,
      true,
      post.title,
    );

    const excerpt = getShortPostContent(post.content, {
      showShort: true,
      maxParagraphs: 2,
      showOnlyTextParagraphs: true,
    });

    assert.ok(Array.isArray(excerpt) && excerpt.length > 0, post.title);
  }
});
