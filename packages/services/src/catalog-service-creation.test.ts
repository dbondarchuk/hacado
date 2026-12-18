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

test("empty service and add-on descriptions are omitted and can be cleared", async (t) => {
  const oldUri = process.env.MONGODB_URI;
  process.env.MONGODB_URI = "mongodb://localhost:27017";
  t.after(() => {
    if (oldUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = oldUri;
  });

  const inserted: Record<string, unknown>[] = [];
  const updates: any[] = [];
  const collection = {
    insertOne: async (document: Record<string, unknown>) => {
      inserted.push(document);
    },
    updateOne: async (_filter: unknown, update: unknown) => {
      updates.push(update);
      return { modifiedCount: 1 };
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

  const catalog = new CatalogService(
    "workspace",
    {} as any,
    { emit: async () => {} } as any,
  );

  t.mock.method(catalog, "checkServiceUniqueName", async () => true);
  t.mock.method(catalog, "checkAddonUniqueName", async () => true);
  t.mock.method(catalog, "getService", async () => ({ name: "Cut" }) as any);
  t.mock.method(catalog, "getAddon", async () => ({ name: "Trim" }) as any);
  const service = {
    name: "Cut",
    description: undefined,
    durationType: "fixed",
    duration: 30,
    isAutoConfirm: "inherit",
    isOnline: false,
  } as const;

  const addon = { name: "Trim", description: undefined };
  await catalog.createService(service, {} as any);
  await catalog.createAddon(addon, {} as any);
  await catalog.updateService("service", service, {} as any);
  await catalog.updateAddon("addon", addon, {} as any);
  assert.ok(inserted.every((row) => !("description" in row)));
  assert.deepEqual(
    updates.map((update) => update.$unset),
    [{ description: "" }, { description: "" }],
  );

  assert.ok(updates.every((update) => !("description" in update.$set)));

  await catalog.updateService(
    "service",
    { ...service, description: "A cut" },
    {} as any,
  );

  await catalog.updateAddon(
    "addon",
    { ...addon, description: "A trim" },
    {} as any,
  );

  assert.deepEqual(
    updates.slice(2).map((update) => update.$set.description),
    ["A cut", "A trim"],
  );

  assert.ok(updates.slice(2).every((update) => !("$unset" in update)));
});
