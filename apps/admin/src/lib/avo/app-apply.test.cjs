const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("esbuild");

test("app proposals use admin routes with permission checks and the original actor", async () => {
  const filename = path.join(__dirname, "app-apply.ts");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  let permissionAllowed = true;
  let appName = "busy-events";
  const stubs = {
    "@/lib/auth/app-access": {
      assertCanAccessConnectedApp: async () => ({ name: appName }),
    },
    "@/lib/auth/sensitive-action": { assertAndConsumeCritical: async () => {} },
    "@hacado/app-store/utils": {
      withCatalogTarget: () => ({ target: "member" }),
    },
    "@hacado/types/apps": {
      ConnectedAppRequestError: class extends Error {},
      isAppProcessStream: () => false,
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
    getAdminCallPermission: async (id, slug, request) => {
      calls.push([
        "permission",
        id,
        slug,
        request.method,
        await request.json(),
      ]);

      return { resource: "app", action: "useUser" };
    },
    getAdminCallCriticalGrant: async () => null,
    processAdminCall: async (id, slug, request, user, actor) => {
      calls.push([
        "dispatch",
        id,
        slug,
        request.method,
        await request.json(),
        user,
        actor,
      ]);

      return Response.json(null);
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

  const invoke = () =>
    compiled.exports.applyConnectedAppRequest(
      { connectedAppsService },
      user,
      new Request("http://localhost"),
      payload,
      actor,
    );

  assert.equal((await invoke()).status, "applied");
  assert.deepEqual(calls[0], [
    "permission",
    "app",
    ["weeks"],
    "PUT",
    { week: 10, events: [] },
  ]);

  assert.deepEqual(calls[1], [
    "dispatch",
    "app",
    ["weeks"],
    "PUT",
    { week: 10, events: [] },
    user,
    actor,
  ]);

  permissionAllowed = false;
  await assert.rejects(invoke());
  assert.equal(calls.filter((call) => call[0] === "dispatch").length, 1);
  permissionAllowed = true;
  appName = "blog";
  await compiled.exports.applyConnectedAppRequest(
    { connectedAppsService },
    user,
    new Request("http://localhost"),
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
    ["posts", "post-id"],
    "PUT",
    { title: "Updated" },
    user,
    actor,
  ]);
});
