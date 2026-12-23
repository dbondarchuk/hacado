import assert from "node:assert/strict";
import test from "node:test";
import { blogPostSchema } from "./models/blog-post";
import { normalizeBlogContent } from "./rich-content";

test("blog content rejects Plate values and accepts current rich text", () => {
  const legacy = [{ type: "p", children: [{ text: "old" }] }];
  const current = [{ type: "paragraph", content: [{ text: "new" }] }];
  assert.equal(blogPostSchema.shape.content.safeParse(legacy).success, false);
  assert.deepEqual(normalizeBlogContent(current), current);
});
