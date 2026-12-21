import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { requestActionSchema } from "../../../packages/app-store/src/apps/blog/models/app";

const document = JSON.parse(
  readFileSync(resolve(__dirname, "../../public/openapi/blog/schema.json"), "utf8"),
);
test("Blog post actions document the matching requests and nullable results", () => {
  const actions = document["x-hacado-actions"] as Array<{
    name: string;
    request: string;
    response: string;
  }>;
  assert.equal(actions.length, 5);
  for (const action of actions) {
    const request = document.components.schemas[action.request];
    assert.equal(request.properties.type.const, action.name);
    assert.ok(request.required.includes("type"));
    assert.ok(document.components.schemas[action.response]);
  }
  assert.ok(
    requestActionSchema.safeParse({ type: "get-blog-posts", query: {} })
      .success,
  );
  assert.ok(
    requestActionSchema.safeParse({ type: "get-blog-post", slug: "hello" })
      .success,
  );
  assert.equal(
    requestActionSchema.safeParse({ type: "get-blog-post" }).success,
    false,
  );
  assert.equal(
    actions.find((a) => a.name === "get-blog-post")?.response,
    "BlogPostResponse",
  );
  assert.ok(
    document.components.schemas.BlogPostResponse.anyOf.some(
      (schema: any) => schema.type === "null",
    ),
  );
});
