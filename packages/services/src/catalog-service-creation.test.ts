import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { test } from "node:test";
import { CatalogService } from "./catalog.service";

test("a workspace can create multiple services", async (t) => {
  const oldUri = process.env.MONGODB_URI;
  process.env.MONGODB_URI = "mongodb://localhost:27017";
  t.after(() => {
    if (oldUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = oldUri;
  });

  const inserted: Array<{ name: string; organizationId: string }> = [];
  const collection = {
    findOne: async () => null,
    insertOne: async (document: { name: string; organizationId: string }) => {
      inserted.push(document);
    },
  };

  t.mock.method(
    MongoClient.prototype,
    "connect",
    async function (this: MongoClient) {
      return this;
    },
  );

  t.mock.method(
    MongoClient.prototype,
    "db",
    () => ({ collection: () => collection }) as any,
  );

  const events: unknown[] = [];
  const catalog = new CatalogService(
    "free-workspace",
    {} as any,
    {
      emit: async (...args: unknown[]) => {
        events.push(args);
      },
    } as any,
  );

  t.mock.method(catalog, "checkServiceUniqueName", async () => true);
  const source = {} as any;
  const service = {
    name: "First",
    description: "First service",
    durationType: "fixed",
    duration: 60,
    isAutoConfirm: "inherit",
    requireDeposit: "inherit",
    isOnline: false,
  } as const;

  await catalog.createService(service, source);
  await catalog.createService({ ...service, name: "Second" }, source);

  assert.deepEqual(
    inserted.map(({ name }) => name),
    ["First", "Second"],
  );

  assert.ok(
    inserted.every(({ organizationId }) => organizationId === "free-workspace"),
  );

  assert.equal(events.length, 2);
});
