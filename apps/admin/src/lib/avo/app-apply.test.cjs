const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("esbuild");

test("app proposals use the app Avo action contract with permission checks and the original actor", async () => {
  const filename = path.join(__dirname, "app-apply.ts");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  let permissionAllowed = true;
  const stubs = {
    "@/lib/auth/app-access": {
      assertCanAccessConnectedApp: async () => ({ name: "busy-events" }),
    },
    "@/lib/auth/sensitive-action": { assertAndConsumeCritical: async () => {} },
    "@hacado/app-store/utils": {
      withCatalogTarget: () => ({ target: "member" }),
    },
    "@hacado/types/apps": {
      ConnectedAppRequestError: class extends Error {},
      isAppProcessStream: (value) =>
        Boolean(value && typeof value === "object" && value.run),
    },
    "@hacado/utils/app-access": {
      canInvokeAppProcess: () => permissionAllowed,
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

  const calls = [];
  const connectedAppsService = {
    getAvoActionPermission: async (id, action, payload) => {
      calls.push(["permission", id, action, payload]);
      return { resource: "app", action: "useUser" };
    },
    getAvoActionCriticalGrant: async () => null,
    processAvoAction: async (id, action, payload, user, actor, request) => {
      calls.push(["dispatch", id, action, payload, user, actor, request.url]);
    },
  };

  const user = { memberId: "member" };
  const actor = { actor: "member", actorId: "member", apiKey: { id: "key" } };
  const payload = {
    appId: "app",
    action: "set-busy-events",
    week: 10,
    events: [],
  };

  const apiRequest = new Request("http://localhost");
  const invoke = () =>
    compiled.exports.applyConnectedAppRequest(
      { connectedAppsService },
      user,
      apiRequest,
      payload,
      actor,
    );

  assert.equal((await invoke()).status, "applied");
  assert.deepEqual(calls[0], [
    "permission",
    "app",
    "set-busy-events",
    { week: 10, events: [] },
  ]);

  assert.deepEqual(calls[1], [
    "dispatch",
    "app",
    "set-busy-events",
    { week: 10, events: [] },
    user,
    actor,
    "http://localhost/",
  ]);

  permissionAllowed = false;
  await assert.rejects(invoke());
  assert.equal(calls.filter((call) => call[0] === "dispatch").length, 1);
  permissionAllowed = true;
  connectedAppsService.processAvoAction = async () =>
    new Response(null, { status: 500 });

  await assert.rejects(invoke());
  connectedAppsService.processAvoAction = async () => ({ run: async () => {} });
  await assert.rejects(invoke());
  connectedAppsService.processAvoAction = async (
    id,
    action,
    payload,
    user,
    actor,
    request,
  ) => {
    calls.push(["dispatch", id, action, payload, user, actor, request.url]);
  };

  await compiled.exports.applyConnectedAppRequest(
    { connectedAppsService },
    user,
    apiRequest,
    {
      appId: "app",
      action: "update-blog-post",
      id: "post-id",
      post: { title: "Updated" },
    },
    actor,
  );

  assert.deepEqual(calls.at(-1), [
    "dispatch",
    "app",
    "update-blog-post",
    { id: "post-id", post: { title: "Updated" } },
    user,
    actor,
    "http://localhost/",
  ]);
});
