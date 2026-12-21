import { apiKey } from "@better-auth/api-key";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { createAuthMiddleware } from "better-auth/api";
import { customSession } from "better-auth/plugins";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { enforceApiKeyOrganization } from "./api-key-organization-policy.ts";
import {
  API_REQUEST_CONTEXT_HEADER,
  createApiRequestContextStore,
} from "./api-request-context-core.ts";

const database = {
  user: [],
  session: [],
  account: [],
  verification: [],
  apikey: [],
};

let activeOrganization = "org-id";
const auth = betterAuth({
  baseURL: "http://localhost:3001",
  secret: "test-secret-that-is-at-least-thirty-two-characters",
  database: memoryAdapter(database),
  emailAndPassword: { enabled: true },
  hooks: {
    before: createAuthMiddleware((ctx) =>
      enforceApiKeyOrganization(ctx, async () => activeOrganization),
    ),
  },
  plugins: [
    apiKey({
      requireName: true,
      defaultPrefix: "hac_",
      enableMetadata: true,
      rateLimit: { enabled: false },
    }),
    customSession(async ({ user, session }) => ({
      ...session,
      user: { ...user, organizationId: "org-id" },
    })),
  ],
});

test("API key organization is server-assigned and cannot be changed", async () => {
  const owner = await signUp("org-owner@example.com");
  activeOrganization = "org-b";
  const key = await auth.api.createApiKey({
    headers: owner,
    body: { name: "B token", metadata: { organizationId: "org-a" } },
  });

  assert.deepEqual(key.metadata, { organizationId: "org-b" });
  activeOrganization = "org-a";
  const verified = await auth.api.verifyApiKey({ body: { key: key.key } });
  assert.deepEqual(verified.key.metadata, { organizationId: "org-b" });
  const listed = await auth.api.listApiKeys({ headers: owner });
  assert.deepEqual(listed.apiKeys[0].metadata, { organizationId: "org-b" });
  await assert.rejects(
    auth.api.updateApiKey({
      headers: owner,
      body: { keyId: key.id, metadata: { organizationId: "org-a" } },
    }),
  );

  activeOrganization = "org-id";
});

async function signUp(email) {
  const result = await auth.api.signUpEmail({
    body: { email, password: "password12345", name: email },
    returnHeaders: true,
  });

  return new Headers({
    cookie: result.headers.get("set-cookie").split(";")[0],
  });
}

test("API keys are hashed, scoped to their owner and stop verifying after revocation", async () => {
  const owner = await signUp("owner@example.com");
  const other = await signUp("other@example.com");
  const created = await auth.api.createApiKey({
    headers: owner,
    body: { name: "Integration" },
  });

  assert.ok(created.key.startsWith("hac_"));
  assert.notEqual(database.apikey[0].key, created.key);
  const result = await auth.api.verifyApiKey({ body: { key: created.key } });
  assert.equal(result.valid, true);
  assert.equal(result.key.name, "Integration");
  const otherKeys = await auth.api.listApiKeys({ headers: other });
  assert.equal(otherKeys.apiKeys.length, 0);
  await assert.rejects(
    auth.api.deleteApiKey({ headers: other, body: { keyId: created.id } }),
  );

  await auth.api.deleteApiKey({ headers: owner, body: { keyId: created.id } });
  assert.equal(
    (await auth.api.verifyApiKey({ body: { key: created.key } })).valid,
    false,
  );
});

test("a verified token can be reused within one request without consuming its rate limit again", async () => {
  const data = {
    user: [],
    session: [],
    account: [],
    verification: [],
    apikey: [],
  };

  const limitedAuth = betterAuth({
    baseURL: "http://localhost:3001",
    secret: "test-secret-that-is-at-least-thirty-two-characters",
    database: memoryAdapter(data),
    emailAndPassword: { enabled: true },
    plugins: [
      apiKey({
        rateLimit: { enabled: true, timeWindow: 60_000, maxRequests: 2 },
      }),
    ],
  });

  const signup = await limitedAuth.api.signUpEmail({
    body: {
      email: "limit@example.com",
      password: "password12345",
      name: "Limit",
    },
    returnHeaders: true,
  });

  const cookie = new Headers({
    cookie: signup.headers.get("set-cookie").split(";")[0],
  });

  const created = await limitedAuth.api.createApiKey({
    headers: cookie,
    body: { name: "Integration" },
  });

  const verified = await limitedAuth.api.verifyApiKey({
    body: { key: created.key },
  });

  assert.equal(verified.valid, true);
  const cache = new Map();
  const contexts = createApiRequestContextStore(
    {
      async set(key, value) {
        cache.set(key, value);
        return "OK";
      },
      async get(key) {
        return cache.get(key) ?? null;
      },
    },
    async (input) => input,
  );

  const contextId = await contexts.create({
    key: created.key,
    expiresAt: verified.key.expiresAt ?? null,
    userId: verified.key.referenceId,
    organizationId: "org",
    apiKey: {
      id: verified.key.id,
      name: verified.key.name,
      preview: verified.key.start,
    },
  });

  const headers = new Headers({
    [API_REQUEST_CONTEXT_HEADER]: contextId,
    "x-api-key": created.key,
  });

  assert.ok(await contexts.read(headers));
  assert.ok(await contexts.read(headers));
  assert.equal(data.apikey[0].requestCount, 1);
  assert.equal(
    (await limitedAuth.api.verifyApiKey({ body: { key: created.key } })).valid,
    true,
  );

  const denied = await limitedAuth.api.verifyApiKey({
    body: { key: created.key },
  });

  assert.equal(denied.valid, false);
  assert.equal(denied.error.code, "RATE_LIMITED");
});
