import assert from "node:assert/strict";
import { test } from "node:test";
import { CachedPagesService } from "./pages-cached.service";
import { PagesService } from "./pages.service";

class TestPagesService extends CachedPagesService {
  public routes() {
    return this.fetchPageRouteEntries();
  }
}

function fakeRedis(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    get: async (key: string) => values.get(key) ?? null,
    eval: async (
      script: string,
      _count: number,
      key: string,
      generationKey: string,
      ...args: (string | number)[]
    ) => {
      if (script.includes("incr")) {
        values.set(
          generationKey,
          String(Number(values.get(generationKey) ?? 0) + 1),
        );

        values.delete(key);
      } else if ((values.get(generationKey) ?? "0") === args[0]) {
        values.set(key, String(args[2]));
      }
    },
  };
}

test("an old empty route cache is reloaded and empty results are not cached", async (t) => {
  const key = "org:pages:routes:org";
  const redis = fakeRedis({ [key]: "[]" });
  let entries: any[] = [];
  t.mock.method(
    PagesService.prototype as any,
    "fetchPageRouteEntries",
    async () => entries,
  );

  const service = new TestPagesService(
    "org",
    {} as any,
    {} as any,
    redis as any,
  );

  assert.deepEqual(await service.routes(), []);
  entries = [{ _id: "1", slug: "home", title: "Home" }];
  assert.deepEqual(await service.routes(), entries);
  assert.deepEqual(JSON.parse(redis.values.get(key)!), entries);
});

test("an in-flight old read cannot repopulate cache after a page change", async (t) => {
  const key = "org:pages:routes:org";
  const redis = fakeRedis();
  let release!: (entries: any[]) => void;
  t.mock.method(
    PagesService.prototype as any,
    "fetchPageRouteEntries",
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );

  const service = new TestPagesService(
    "org",
    {} as any,
    {} as any,
    redis as any,
  );

  const pending = service.routes();
  while (!release) await new Promise((resolve) => setImmediate(resolve));
  await service.invalidateRouteCache();
  release([{ _id: "old", slug: "old", title: "Old" }]);
  await pending;
  assert.equal(redis.values.has(key), false);
});

test("page changes invalidate routes even when an event fails after the write", async (t) => {
  const key = "org:pages:routes:org";
  const redis = fakeRedis({ [key]: "[]" });
  t.mock.method(PagesService.prototype, "createPage", async () => {
    throw new Error("notification failed");
  });

  const service = new TestPagesService(
    "org",
    {} as any,
    {} as any,
    redis as any,
  );

  await assert.rejects(
    service.createPage({} as any, { actor: "system" }),
    /notification failed/,
  );

  assert.equal(redis.values.has(key), false);
});
