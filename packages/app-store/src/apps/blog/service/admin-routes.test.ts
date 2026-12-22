import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import type { SessionUser } from "@hacado/types/users";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BlogConnectedApp } from "./service";

test("blog post lists use GET with validated query parameters", async () => {
  const app = new BlogConnectedApp({
    organizationId: "org",
  } as IConnectedAppProps);

  const appData = { _id: "app", organizationId: "org" } as ConnectedAppData;
  const user = { memberId: "member" } as SessionUser;
  let received: unknown;
  (app as any).processGetBlogPostsRequest = async (
    _app: unknown,
    data: unknown,
  ) => {
    received = data;
    return { items: [], total: 0 };
  };

  const search = new URLSearchParams({
    limit: "10",
    isPublished: "false",
    sort: JSON.stringify([{ id: "title", desc: false }]),
  });

  const response = await app.processAdminCall(
    appData,
    ["posts"],
    new Request(`http://localhost?${search}`),
    user,
  );

  assert.deepEqual(await (response as Response).json(), {
    items: [],
    total: 0,
  });

  assert.deepEqual(received, {
    query: {
      limit: 10,
      isPublished: false,
      sort: [{ id: "title", desc: false }],
    },
  });

  assert.equal(
    await app.processAdminCall(
      appData,
      ["get-blog-posts"],
      new Request("http://localhost", { method: "POST", body: "{}" }),
      user,
    ),
    undefined,
  );
});
