import assert from "node:assert/strict";
import { test } from "node:test";
import { CachedConfigurationService } from "./configuration-cached.service";
import { ConfigurationService } from "./configuration.service";

function fakeRedis(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    get: async (key: string) => values.get(key) ?? null,
    setex: async (key: string, _ttl: number, value: string) => {
      values.set(key, value);
    },
    del: async (...keys: string[]) => {
      for (const key of keys) values.delete(key);
    },
  };
}

test("stale empty core configuration caches are repaired from the database", async (t) => {
  const redis = fakeRedis({
    "org:config:org:general": "{}",
    "org:config:org:brand": "{}",
    "org:config:org:booking": "{}",
  });

  const db = {
    general: {
      name: "Business",
      email: "owner@example.com",
      timeZone: "UTC",
      country: "US",
      currency: "USD",
    },
    brand: { title: "Business" },
    booking: { catalog: [] },
  };

  t.mock.method(
    ConfigurationService.prototype,
    "getConfiguration",
    async (key: string) => db[key as keyof typeof db] as any,
  );

  const service = new CachedConfigurationService(
    "org",
    {} as any,
    redis as any,
  );

  for (const key of ["general", "brand", "booking"] as const) {
    assert.deepEqual(await service.getConfiguration(key), db[key]);
    assert.deepEqual(
      JSON.parse(redis.values.get(`org:config:org:${key}`)!),
      db[key],
    );
  }
});

test("missing core configuration is not cached, but optional configuration misses remain cached", async (t) => {
  const redis = fakeRedis({ "org:config:org:social": "{}" });
  let general: any = {};
  let calls = 0;
  t.mock.method(
    ConfigurationService.prototype,
    "getConfiguration",
    async (key: string) => {
      calls++;
      return (key === "general" ? general : {}) as any;
    },
  );

  const service = new CachedConfigurationService(
    "org",
    {} as any,
    redis as any,
  );

  assert.deepEqual(await service.getConfiguration("general"), {});
  assert.equal(redis.values.has("org:config:org:general"), false);
  general = { name: "Saved" };
  assert.deepEqual(await service.getConfiguration("general"), general);
  assert.deepEqual(await service.getConfiguration("social"), {});
  assert.equal(calls, 2);
});

test("saving setup configuration replaces a previously cached miss", async (t) => {
  const redis = fakeRedis({ "org:config:org:general": "{}" });
  const general = {
    name: "Business",
    email: "owner@example.com",
    timeZone: "UTC",
    country: "US",
    currency: "USD",
  };

  let saved: unknown;
  t.mock.method(
    ConfigurationService.prototype,
    "setConfiguration",
    async (_key: string, value: unknown) => {
      saved = value;
    },
  );

  const service = new CachedConfigurationService(
    "org",
    {} as any,
    redis as any,
  );

  await service.setConfiguration("general", general as any, {
    actor: "system",
  });

  assert.deepEqual(saved, general);
  assert.deepEqual(
    JSON.parse(redis.values.get("org:config:org:general")!),
    general,
  );

  assert.deepEqual(await service.getConfiguration("general"), general);
});

test("saving invalidates the cache when notification fails after a database write", async (t) => {
  const redis = fakeRedis({ "org:config:org:general": "{}" });
  t.mock.method(
    ConfigurationService.prototype,
    "setConfiguration",
    async () => {
      throw new Error("notification failed");
    },
  );

  const service = new CachedConfigurationService(
    "org",
    {} as any,
    redis as any,
  );

  await assert.rejects(
    service.setConfiguration("general", {} as any, { actor: "system" }),
    /notification failed/,
  );

  assert.equal(redis.values.has("org:config:org:general"), false);
});

test("bypassing cached reads still updates the shared cache on writes", async (t) => {
  const redis = fakeRedis({
    "org:config:org:booking": JSON.stringify({ catalog: [] }),
  });

  const booking = { catalog: [{ type: "service", serviceId: "service" }] };
  t.mock.method(
    ConfigurationService.prototype,
    "getConfiguration",
    async () => booking as any,
  );

  t.mock.method(
    ConfigurationService.prototype,
    "setConfiguration",
    async () => {},
  );

  const service = new CachedConfigurationService(
    "org",
    {} as any,
    redis as any,
    true,
  );

  assert.deepEqual(await service.getConfiguration("booking"), booking);
  await service.setConfiguration("booking", booking as any, {
    actor: "system",
  });

  assert.deepEqual(
    JSON.parse(redis.values.get("org:config:org:booking")!),
    booking,
  );
});
