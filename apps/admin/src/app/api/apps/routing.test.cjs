const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("esbuild");
const {
  getSortedRoutes,
} = require("next/dist/shared/lib/router/utils/sorted-routes");

const {
  getRouteRegex,
} = require("next/dist/shared/lib/router/utils/route-regex");

const {
  getRouteMatcher,
} = require("next/dist/shared/lib/router/utils/route-matcher");

const {
  appsApi: { callAdminApp, callStaticAdminApp },
} = require("@hacado/api-sdk/admin/apps");

const {
  appsApi: { callAppApi },
} = require("@hacado/api-sdk/client/apps");

function loadHandler(relativePath, stubs) {
  const filename = path.join(__dirname, relativePath, "route.ts");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(path.dirname(filename));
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

  return compiled.exports;
}

test("admin and public SDK calls reach their respective app dispatchers", async () => {
  const user = { memberId: "member", organizationId: "org" };
  const actor = { actor: "member", actorId: "member" };
  let allowed = true;
  const calls = [];
  const record = (namespace) => async (id, slug, request) => {
    calls.push({ namespace, id, slug, method: request.method });
    return Response.json({ namespace, slug });
  };

  const services = {
    connectedAppsService: {
      processAppCall: record("public"),
      processAdminCall: record("admin"),
      processStaticAdminCall: record("static-admin"),
      getAdminCallPermission: async () => ({
        resource: "page",
        action: "update",
      }),
      getAdminCallCriticalGrant: async () => null,
    },
  };

  const stubs = {
    "@/app/utils": {
      getSession: async () => ({ user }),
      getActor: async () => actor,
      getServicesContainer: async () => services,
    },
    "@/lib/auth/app-access": {
      assertCanAccessConnectedApp: async () => ({ name: "forms" }),
    },
    "@/lib/auth/sensitive-action": { sensitiveErrorResponse: () => null },
    "@hacado/logger": {
      getLoggerFactory: () => () => ({ debug() {}, warn() {}, error() {} }),
    },
    "@hacado/app-store": { AvailableApps: { caldav: { target: "member" } } },
    "@hacado/app-store/utils": {
      withCatalogTarget: () => ({ target: "company" }),
    },
    "@hacado/utils/app-access": { canInvokeAppProcess: () => allowed },
    "@hacado/utils/permissions": {
      hasPermission: () => allowed,
      meetsRequiredPermission: () => allowed,
    },
    "@hacado/types/apps": {
      ConnectedAppRequestError: class extends Error {},
      isAppProcessStream: () => false,
    },
    "next/server": {
      NextResponse: { json: (value, init) => Response.json(value, init) },
    },
  };

  const handlers = {
    "/api/apps/[id]/[...slug]": loadHandler("[id]/[...slug]", stubs),
    "/api/apps/[id]/admin/[...slug]": loadHandler(
      "[id]/admin/[...slug]",
      stubs,
    ),
    "/api/apps/static/[appName]/admin/[...slug]": loadHandler(
      "static/[appName]/admin/[...slug]",
      stubs,
    ),
  };

  const routes = getSortedRoutes([
    ...Object.keys(handlers),
    "/api/apps/[id]/data",
    "/api/apps/[id]/status",
    "/api/apps/[id]/login-url",
  ]);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const request = new Request(new URL(String(url), "http://localhost"), init);
    const pathname = new URL(request.url).pathname;
    const route = routes.find((candidate) =>
      getRouteMatcher(getRouteRegex(candidate))(pathname),
    );

    assert.ok(
      route && handlers[route],
      `Unexpected route for ${pathname}: ${route}`,
    );

    const params = getRouteMatcher(getRouteRegex(route))(pathname);
    return handlers[route][request.method](request, {
      params: Promise.resolve(params),
    });
  };

  try {
    assert.deepEqual(
      await callAppApi({
        appId: "app",
        path: "forms",
        method: "POST",
        body: {},
      }),
      {
        namespace: "public",
        slug: ["forms"],
      },
    );

    assert.deepEqual(await callAdminApp("app", "forms", { method: "GET" }), {
      namespace: "admin",
      slug: ["forms"],
    });

    assert.deepEqual(
      await callAdminApp("app", "posts/post-id", { method: "PATCH", data: {} }),
      {
        namespace: "admin",
        slug: ["posts", "post-id"],
      },
    );

    assert.deepEqual(
      await callStaticAdminApp("caldav", "calendars", { data: {} }),
      {
        namespace: "static-admin",
        slug: ["calendars"],
      },
    );

    assert.deepEqual(
      calls.map(({ namespace, id, method }) => [namespace, id, method]),
      [
        ["public", "app", "POST"],
        ["admin", "app", "GET"],
        ["admin", "app", "PATCH"],
        ["static-admin", "caldav", "POST"],
      ],
    );

    allowed = false;
    await assert.rejects(callAdminApp("app", "forms", { method: "GET" }), {
      status: 403,
    });

    await assert.rejects(
      callStaticAdminApp("caldav", "calendars", { data: {} }),
      { status: 403 },
    );

    assert.equal(calls.length, 4);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
