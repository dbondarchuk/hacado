import assert from "node:assert/strict";
import { test } from "node:test";
import type { BlogPost } from "../../models/blog-post";
import {
  blogPostJsonLd,
  serializeBlogPostJsonLd,
  shouldGeneratePostJsonLd,
} from "./json-ld";

const post = {
  title: "A post </script>",
  slug: "hello",
  isPublished: true,
  publicationDate: new Date("2026-01-02T12:00:00Z"),
  updatedAt: new Date("2026-02-03T14:30:00Z"),
  featuredImage: "/assets/photo.jpg",
} as BlogPost;

test("only an enabled published post on its detail route generates markup", () => {
  const context = {
    enabled: true,
    post,
    postLink: "/journal/hello",
    path: "journal/hello",
    slug: "hello",
  };

  assert.equal(shouldGeneratePostJsonLd(context), true);
  assert.equal(shouldGeneratePostJsonLd({ ...context, enabled: false }), false);
  assert.equal(
    shouldGeneratePostJsonLd({
      ...context,
      post: { ...post, isPublished: false },
    }),
    false,
  );

  assert.equal(
    shouldGeneratePostJsonLd({ ...context, path: "journal" }),
    false,
  );

  assert.equal(shouldGeneratePostJsonLd({ ...context, slug: "other" }), false);
  assert.equal(
    shouldGeneratePostJsonLd({ ...context, preview: "true" }),
    false,
  );
});

test("post JSON-LD uses the site's URL and escapes script content", () => {
  const data = blogPostJsonLd({
    post,
    postLink: "/journal/hello",
    websiteUrl: "https://example.com",
    authorName: " Jane ",
    publisherName: "Studio",
  });

  assert.equal(data.url, "https://example.com/journal/hello");
  assert.equal(data.image, "https://example.com/assets/photo.jpg");
  assert.equal(data.datePublished, "2026-01-02T12:00:00.000Z");
  assert.equal(data.dateModified, "2026-02-03T14:30:00.000Z");
  assert.equal(data.author?.name, "Jane");
  assert.equal(data.publisher?.name, "Studio");
  const serialized = serializeBlogPostJsonLd(data);
  assert.ok(!serialized.includes("</script>"));
  assert.equal(JSON.parse(serialized).headline, post.title);
});

test("omits missing, invalid or pre-publication modification dates", () => {
  for (const updatedAt of [
    undefined,
    new Date("invalid"),
    new Date("2026-01-01"),
  ]) {
    const data = blogPostJsonLd({
      post: { ...post, updatedAt } as BlogPost,
      postLink: "/journal/hello",
      websiteUrl: "https://example.com",
    });

    assert.equal(data.dateModified, undefined);
  }
});
