import { transformSync } from "esbuild";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "node:module";
import path from "node:path";
import { test } from "node:test";
import * as requestSource from "./events/app-request-source";

test("app lifecycle events preserve the requesting member and API token", async () => {
  const filename = path.join(__dirname, "connected-apps.service.ts");
  const source = transformSync(readFileSync(filename, "utf8"), {
    loader: "ts",
    format: "cjs",
    target: "node22",
  }).code;

  const compiled = new Module(filename, module) as any;
  compiled.filename = filename;
  compiled.paths = (Module as any)._nodeModulePaths(__dirname);
  let app: any;
  const collection = {
    insertOne: async (value: any) => {
      app = { ...value };
    },
    findOne: async () => ({ ...app }),
    updateOne: async (_filter: unknown, update: any) => {
      app = { ...app, ...update.$set };
    },
    deleteOne: async () => {},
  };

  const events: any[] = [];
  const stubs: Record<string, any> = {
    "@hacado/app-store/services": {
      ServiceAvailableApps: { example: { target: "company" } },
    },
    "@hacado/types/events": {
      APP_INSTALLED_EVENT_TYPE: "installed",
      APP_UNINSTALLED_EVENT_TYPE: "uninstalled",
      APP_CONNECTED_EVENT_TYPE: "connected",
      APP_FAILED_EVENT_TYPE: "failed",
    },
    "./database": {
      getDbConnection: async () => ({ collection: () => collection }),
    },
    "./events/app-request-source": requestSource,
    "./services/base.service": {
      BaseService: class {
        organizationId: string;
        loggerFactory = () => ({ debug() {}, warn() {}, error() {} });
        constructor(_name: string, organizationId: string) {
          this.organizationId = organizationId;
        }
      },
    },
    mongodb: {
      ObjectId: class {
        toString() {
          return "app-id";
        }
      },
    },
    react: { cache: (fn: unknown) => fn },
  };

  compiled.require = (id: string) => stubs[id] ?? {};
  compiled._compile(source, filename);
  const service = new compiled.exports.ConnectedAppsService("org", () => ({
    eventService: {
      emit: async (type: string, payload: unknown, actor: unknown) =>
        events.push({ type, payload, actor }),
    },
  }));

  service.getAppService = async () => ({
    app,
    service: {
      install: async () => service.updateApp(app._id, { status: "connected" }),
    },
  });

  service.cleanupAppReferences = async () => {};
  const actor = {
    actor: "member",
    actorId: "member",
    apiKey: { id: "key", name: "Integration", preview: "hac_abc" },
  };

  const id = await service.createNewApp("example", "member", actor);
  assert.deepEqual(
    events.map((event) => event.type),
    ["connected", "installed"],
  );

  assert.ok(events.every((event) => event.actor === actor));
  await service.deleteApp(id, actor);
  assert.equal(events.at(-1).type, "uninstalled");
  assert.equal(events.at(-1).actor, actor);
  await requestSource.runWithAppRequestSource("org", actor as any, () =>
    service.updateApp(id, { status: "pending" }),
  );

  await requestSource.runWithAppRequestSource("org", actor as any, () =>
    service.updateApp(id, { status: "connected" }),
  );

  assert.equal(events.at(-1).type, "connected");
  assert.equal(events.at(-1).actor, actor);
  await service.updateApp(id, { status: "failed" });
  assert.deepEqual(events.at(-1).actor, { actor: "system" });
  await service.updateApp(id, { status: "connected" }, undefined, actor);
  assert.equal(events.at(-1).actor, actor);
});
