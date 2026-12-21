const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("esbuild");

test("app status changes pass the API actor to the lifecycle service", async () => {
  const filename = path.join(__dirname, "route.ts");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  const actor = {
    actor: "member",
    actorId: "member",
    apiKey: { id: "key", name: "Integration", preview: "hac_abc" },
  };

  const calls = [];
  const stubs = {
    "@/app/utils": {
      getActor: async () => actor,
      getSession: async () => ({ user: { memberId: "member" } }),
      getServicesContainer: async () => ({
        connectedAppsService: {
          updateApp: async (...args) => calls.push(args),
        },
      }),
    },
    "@/lib/auth/app-access": { assertCanAccessConnectedApp: async () => ({}) },
    "@/lib/auth/app-status-schema": {
      appStatusUpdateSchema: { safeParse: (data) => ({ success: true, data }) },
    },
    "@hacado/app-store/utils": {
      withCatalogTarget: () => ({ target: "member" }),
    },
    "@hacado/logger": { getLoggerFactory: () => () => ({ debug() {} }) },
    "@hacado/types/general": { okStatus: "ok" },
    "@hacado/utils/permissions": { hasPermission: () => true },
    "next/server": {
      NextResponse: {
        json: (body, init) => ({ body, status: init?.status ?? 200 }),
      },
    },
  };

  compiled.require = (id) => stubs[id] ?? {};
  compiled._compile(
    transformSync(fs.readFileSync(filename, "utf8"), {
      loader: "ts",
      format: "cjs",
      target: "node22",
    }).code,
    filename,
  );

  const body = { status: "connected", statusText: "Ready" };
  const response = await compiled.exports.PATCH(
    { json: async () => body },
    { params: Promise.resolve({ id: "app" }) },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(calls, [["app", body, undefined, actor]]);
});
