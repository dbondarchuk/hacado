const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("esbuild");

test("admin AI streams keep their actor and agent context", async () => {
  const filename = path.join(__dirname, "route.ts");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  const actor = { actor: "member", actorId: "member", apiKey: { id: "key" } };
  const user = { memberId: "member", organizationId: "org" };
  const calls = [];
  const services = {
    connectedAppsService: {
      getAdminCallPermission: async () => ({
        resource: "page",
        action: "update",
      }),
      getAdminCallCriticalGrant: async () => null,
      processAdminCall: async (
        _id,
        slug,
        _request,
        receivedUser,
        receivedActor,
      ) => {
        calls.push([slug, receivedUser, receivedActor]);
        return {
          stream: true,
          run: async ({ emit }) => {
            emit("progress", { step: 1 });
            return { ok: true };
          },
        };
      },
    },
  };

  const stubs = {
    "@/app/utils": {
      getActor: async () => actor,
      getSession: async () => ({ user }),
      getServicesContainer: async () => services,
    },
    "@/lib/auth/app-access": {
      assertCanAccessConnectedApp: async () => ({ name: "forms" }),
    },
    "@/lib/auth/payment-destination-alert": {},
    "@/lib/auth/sensitive-action": { sensitiveErrorResponse: () => null },
    "@/lib/avo/specialist-agents": { createAvoAgentToolDeps: () => ({}) },
    "@hacado/app-store/utils": {
      withCatalogTarget: () => ({ target: "company" }),
    },
    "@hacado/ai-avo": {
      runWithAvoAgentDeps: (_deps, fn) => {
        calls.push("agent-context");
        return fn();
      },
    },
    "@hacado/types/apps": {
      APP_PROCESS_SSE_DONE: "done",
      APP_PROCESS_SSE_ERROR: "error",
      ConnectedAppRequestError: class extends Error {},
      isAppProcessStream: (value) => value?.stream === true,
    },
    "@hacado/utils/app-access": { canInvokeAppProcess: () => true },
    "@hacado/utils/sse": {
      encodeSse: (event, data) =>
        new TextEncoder().encode(
          `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
        ),
      wantsEventStream: (value) => value?.includes("text/event-stream"),
    },
    "next/server": {
      NextResponse: { json: (value, init) => Response.json(value, init) },
    },
  };

  compiled.require = (id) => stubs[id] ?? {};
  compiled._compile(
    transformSync(fs.readFileSync(filename, "utf8"), {
      loader: "ts",
      format: "cjs",
      target: "node22",
      supported: { "dynamic-import": false },
    }).code,
    filename,
  );

  const request = new Request("http://localhost", {
    method: "POST",
    headers: { Accept: "text/event-stream" },
    body: "{}",
  });

  const response = await compiled.exports.POST(request, {
    params: Promise.resolve({ id: "app", slug: ["ai", "generate"] }),
  });

  const body = await response.text();
  assert.match(body, /event: progress/);
  assert.match(body, /event: done/);
  assert.deepEqual(calls.filter(Array.isArray), [
    [["ai", "generate"], user, actor],
  ]);

  assert.equal(calls.filter((call) => call === "agent-context").length, 2);
  const jsonResponse = await compiled.exports.POST(
    new Request("http://localhost", { method: "POST", body: "{}" }),
    { params: Promise.resolve({ id: "app", slug: ["ai", "generate"] }) },
  );

  assert.deepEqual(await jsonResponse.json(), { ok: true });
});
