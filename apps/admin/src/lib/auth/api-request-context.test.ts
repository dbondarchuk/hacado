import assert from "node:assert/strict";
import { test } from "node:test";
import {
  API_REQUEST_CONTEXT_HEADER,
  createApiRequestContextStore,
} from "./api-request-context-core";

test("verified request context is bound to the token and organization", async () => {
  const values = new Map<string, string>();
  let ttl = 0;
  const cache = {
    async set(key: string, value: string, _expiry: "EX", seconds: number) {
      ttl = seconds;
      values.set(key, value);
      return "OK";
    },
    async get(key: string) {
      return values.get(key) ?? null;
    },
  };

  const store = createApiRequestContextStore(cache, async (input) => input);
  const context = await store.create({
    userId: "user",
    organizationId: "org-a",
    key: "secret-token",
    expiresAt: null,
    apiKey: { id: "key-id", name: "Integration", preview: "hac_abc" },
  });

  assert.ok(ttl > 0);
  assert.equal([...values.values()][0].includes("secret-token"), false);
  const headers = new Headers({
    [API_REQUEST_CONTEXT_HEADER]: context,
    "x-api-key": "secret-token",
  });

  const result = await store.read(headers);
  assert.equal(result?.session.organizationId, "org-a");
  assert.equal(result?.apiKey.id, "key-id");
  headers.set("x-api-key", "different-token");
  assert.equal(await store.read(headers), null);
  headers.set(
    API_REQUEST_CONTEXT_HEADER,
    "00000000-0000-4000-8000-000000000000",
  );

  assert.equal(await store.read(headers), null);
});

test("concurrent requests reuse a token context without sharing it with other tokens", async () => {
  const values = new Map<string, string>();
  const store = createApiRequestContextStore(
    {
      async set(key: string, value: string) {
        values.set(key, value);
        return "OK";
      },
      async get(key: string) {
        return values.get(key) ?? null;
      },
    },
    async (input) => input,
  );

  const input = {
    userId: "user",
    organizationId: "org",
    key: "secret",
    expiresAt: null,
    apiKey: { id: "key-id", name: "Integration", preview: "hac_abc" },
  };

  const ids = await Promise.all(
    Array.from({ length: 100 }, () => store.create(input)),
  );

  assert.equal(new Set(ids).size, 1);
  assert.equal(values.size, 1);
  const other = await store.create({
    ...input,
    key: "other-secret",
    apiKey: { ...input.apiKey, id: "other-id" },
  });

  assert.notEqual(other, ids[0]);
  assert.equal(values.size, 2);
  assert.ok(
    await store.read(
      new Headers({
        [API_REQUEST_CONTEXT_HEADER]: ids[0],
        "x-api-key": "secret",
      }),
    ),
  );

  assert.equal(
    await store.read(
      new Headers({
        [API_REQUEST_CONTEXT_HEADER]: other,
        "x-api-key": "secret",
      }),
    ),
    null,
  );
});

test("request context fails closed when the bound membership is gone", async () => {
  const values = new Map<string, string>();
  const store = createApiRequestContextStore(
    {
      async set(key: string, value: string) {
        values.set(key, value);
        return "OK";
      },
      async get(key: string) {
        return values.get(key) ?? null;
      },
    },
    async () => null,
  );

  const id = await store.create({
    userId: "user",
    organizationId: "org-a",
    key: "key",
    expiresAt: null,
    apiKey: { id: "id", name: null, preview: null },
  });

  assert.equal(
    await store.read(
      new Headers({ [API_REQUEST_CONTEXT_HEADER]: id, "x-api-key": "key" }),
    ),
    null,
  );
});

test("request context stops working once the token expires", async () => {
  const values = new Map<string, string>();
  const store = createApiRequestContextStore(
    {
      async set(key: string, value: string) {
        values.set(key, value);
        return "OK";
      },
      async get(key: string) {
        return values.get(key) ?? null;
      },
    },
    async (input) => input,
  );

  const id = await store.create({
    userId: "user",
    organizationId: "org",
    key: "key",
    apiKey: { id: "id", name: null, preview: null },
    expiresAt: new Date(Date.now() - 1_000),
  });

  assert.equal(
    await store.read(
      new Headers({ [API_REQUEST_CONTEXT_HEADER]: id, "x-api-key": "key" }),
    ),
    null,
  );
});
