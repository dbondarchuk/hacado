import assert from "node:assert/strict";
import { test } from "node:test";
import type { BlogPost } from "../../models/blog-post";
import { publicBlogPost } from "./public-blog-post";

test("public post rendering accepts only published posts", () => {
  const published = { isPublished: true, title: "Published" } as BlogPost;
  const draft = { isPublished: false, title: "Private draft" } as BlogPost;
  const missingStatus = { title: "Private" } as BlogPost;

  assert.equal(publicBlogPost(published), published);
  assert.equal(publicBlogPost(draft), null);
  assert.equal(publicBlogPost(missingStatus), null);
  assert.equal(publicBlogPost(null), null);
});
