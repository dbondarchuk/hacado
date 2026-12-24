import type { IConnectedAppProps } from "@hacado/types/apps";
import type { SessionUser } from "@hacado/types/users";
import { parseJSON } from "@hacado/utils/fetch-with-json";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BLOG_POST_UPDATED_EVENT_TYPE } from "../models/events";
import { BlogConnectedApp } from "./service";

test("blog patch preserves omitted fields and enforces validation and app scope", async () => {
  const id = "111111111111111111111111";
  const otherId = "222222222222222222222222";
  const missingId = "333333333333333333333333";
  const original = {
    _id: id,
    appId: "blog",
    organizationId: "org",
    title: "Original",
    slug: "original",
    isPublished: true,
    publicationDate: new Date("2025-01-01T00:00:00Z"),
    tags: ["news"],
    author: { type: "custom", name: "Alex" },
    content: { text: "Original" },
  };

  const other = { ...original, _id: otherId, slug: "taken" };
  const posts = [original, other];
  const events: Array<{ type: string; source: unknown }> = [];
  let updateCount = 0;
  const collection = {
    async updateOne(filter: any, update: any) {
      updateCount++;
      const post = posts.find(
        (item) =>
          item._id === filter._id &&
          item.appId === filter.appId &&
          item.organizationId === filter.organizationId,
      );

      if (!post) return { matchedCount: 0 };

      Object.assign(post, update.$set);
      return { matchedCount: 1 };
    },
    aggregate(stages: any[]) {
      const filter = stages[0].$match;
      const matches = posts.filter(
        (item) =>
          (!filter._id ||
            (typeof filter._id === "string"
              ? item._id === filter._id
              : item._id !== filter._id.$ne)) &&
          (!filter.slug || item.slug === filter.slug) &&
          item.appId === filter.appId &&
          item.organizationId === filter.organizationId,
      );

      return {
        hasNext: async () => matches.length > 0,
        toArray: async () => matches,
      };
    },
  };

  const app = new BlogConnectedApp({
    organizationId: "org",
    getDbConnection: async () => ({ collection: () => collection }),
    services: {
      eventService: {
        emit: async (type: string, _payload: unknown, source: unknown) =>
          events.push({ type, source }),
      },
    },
  } as unknown as IConnectedAppProps);

  const appData = { _id: "blog", organizationId: "org" } as any;
  const user = { memberId: "member" } as SessionUser;
  const patch = (post: unknown, postId = id, appId = "blog") =>
    app
      .processAdminCall(
        { ...appData, _id: appId },
        ["posts", postId],
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify(post),
        }),
        user,
      )
      .then(async (response) => parseJSON(await (response as Response).text()));

  assert.deepEqual(
    app.getRequiredPermissionForAdminCall(
      appData,
      ["posts", id],
      new Request("http://localhost", { method: "PATCH" }),
    ),
    { resource: "page", action: "update" },
  );

  const result = await patch({
    title: "Changed",
    isPublished: false,
    tags: [],
    content: null,
  });

  assert.equal(result.title, "Changed");
  assert.equal(result.slug, "original");
  assert.equal(result.isPublished, false);
  assert.deepEqual(result.tags, []);
  assert.equal(result.content, null);
  assert.deepEqual(result.author, { type: "custom", name: "Alex" });
  assert.equal(
    result.publicationDate.toISOString(),
    "2025-01-01T00:00:00.000Z",
  );

  assert.equal(events[0].type, BLOG_POST_UPDATED_EVENT_TYPE);
  assert.deepEqual(events[0].source, { actor: "member", actorId: "member" });

  await assert.rejects(
    patch({ slug: "taken" }),
    (error: any) => error.code === "blog_post_slug_not_unique",
  );

  const renamed = await patch({
    slug: "new-slug",
    publicationDate: "2026-01-02T12:00:00.000Z",
  });

  assert.equal(renamed.slug, "new-slug");
  assert.equal(renamed.title, "Changed");
  assert.equal(
    renamed.publicationDate.toISOString(),
    "2026-01-02T12:00:00.000Z",
  );

  await assert.rejects(
    patch({}),
    (error: any) => error.code === "invalid_blog_request",
  );

  await assert.rejects(
    patch({ title: "" }),
    (error: any) => error.code === "invalid_blog_request",
  );

  await assert.rejects(
    patch({ unknown: 1 }),
    (error: any) => error.code === "invalid_blog_request",
  );

  assert.equal(updateCount, 2);
  assert.equal(await patch({ title: "Missing" }, missingId), null);
  assert.equal(await patch({ title: "Other app" }, id, "other-blog"), null);
  assert.equal(events.length, 2);
  assert.equal(original.title, "Changed");
});
