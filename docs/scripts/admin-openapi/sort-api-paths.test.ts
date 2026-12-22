import assert from "node:assert/strict";
import { test } from "node:test";
import { sortApiPaths } from "../../components/sort-api-paths";

test("sorts paths and HTTP methods while retaining path metadata", () => {
  const input = {
    "/z": {
      delete: {},
      post: {},
      parameters: [{ name: "id" }],
      get: {},
      patch: {},
      put: {},
    },
    "/a": { delete: {}, get: {}, head: {}, post: {} },
  };
  const result = sortApiPaths(input);
  assert.deepEqual(Object.keys(result), ["/a", "/z"]);
  assert.deepEqual(Object.keys(result["/z"]), [
    "parameters",
    "get",
    "post",
    "put",
    "patch",
    "delete",
  ]);
  assert.deepEqual(Object.keys(result["/a"]), [
    "get",
    "post",
    "delete",
    "head",
  ]);
  assert.deepEqual(result["/z"].parameters, [{ name: "id" }]);
  assert.deepEqual(Object.keys(input), ["/z", "/a"]);
});

test("groups collection and parameter routes before named subroutes", () => {
  const paths = {
    "/api/posts/search": {},
    "/api/posts/{id}/comments/{commentId}": {},
    "/api/posts/{id}": {},
    "/api/posts": {},
    "/api/posts/{id}/comments": {},
    "/api/posts/bulk": {},
    "/api/customers/{id}": {},
    "/api/customers": {},
  };
  assert.deepEqual(Object.keys(sortApiPaths(paths)), [
    "/api/customers",
    "/api/customers/{id}",
    "/api/posts",
    "/api/posts/{id}",
    "/api/posts/{id}/comments",
    "/api/posts/{id}/comments/{commentId}",
    "/api/posts/bulk",
    "/api/posts/search",
  ]);
});
