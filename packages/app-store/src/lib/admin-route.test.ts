import assert from "node:assert/strict";
import { test } from "node:test";
import { matchAppAdminRoute } from "./admin-route";

test("app routes extract IDs, respect HTTP methods, and prefer literal segments", () => {
  const routes = [
    { method: "GET", path: "posts/:postId" },
    { method: "PATCH", path: "posts/:postId" },
    { method: "GET", path: "posts/check" },
  ];

  assert.deepEqual(matchAppAdminRoute(routes, ["posts", "abc"], "PATCH"), {
    route: routes[1],
    params: { postId: "abc" },
  });

  assert.deepEqual(matchAppAdminRoute(routes, ["posts", "check"], "GET"), {
    route: routes[2],
    params: {},
  });

  assert.equal(
    matchAppAdminRoute(routes, ["posts", "abc"], "DELETE"),
    undefined,
  );

  assert.throws(
    () =>
      matchAppAdminRoute(
        [
          { method: "GET", path: "posts/:id" },
          { method: "GET", path: "posts/:slug" },
        ],
        ["posts", "abc"],
        "GET",
      ),
    /Ambiguous/,
  );
});
