import { NextRequest } from "next/server";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { GET as health } from "../app/health/route";
import { proxy } from "../proxy";
import { consoleBasePath, demoUrl, isLocalDevelopmentHost } from "./paths";

const originalDomain = process.env.DEMO_BASE_DOMAIN;
const originalConsoleOrigin = process.env.CONSOLE_ORIGIN;

test("serves a health response without proxy rewriting", async () => {
  const response = health();
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "ok");
  assert.equal(
    proxy(new NextRequest("http://localhost:3010/health")).headers.get(
      "x-middleware-rewrite",
    ),
    null,
  );
});

before(() => {
  process.env.DEMO_BASE_DOMAIN = "demo.example";
  delete process.env.CONSOLE_ORIGIN;
});

after(() => {
  if (originalDomain === undefined) delete process.env.DEMO_BASE_DOMAIN;
  else process.env.DEMO_BASE_DOMAIN = originalDomain;

  if (originalConsoleOrigin === undefined) delete process.env.CONSOLE_ORIGIN;
  else process.env.CONSOLE_ORIGIN = originalConsoleOrigin;
});

test("routes an independently configured console hostname", () => {
  process.env.CONSOLE_ORIGIN = "https://admin.other.example:8443";
  try {
    const request = (host: string, path: string) =>
      new NextRequest(`https://${host}${path}`, { headers: { host } });

    for (const path of [
      "/",
      "/api/auth/callback/internal",
      "/api/openapi.json",
      "/public/assets/123",
    ]) {
      const response = proxy(request("admin.other.example:8443", path));
      assert.equal(
        new URL(response.headers.get("x-middleware-rewrite")!).pathname,
        `/console${path === "/" ? "" : path}`,
      );
    }

    const demo = proxy(request("salon.demo.example", "/book"));
    assert.equal(
      new URL(demo.headers.get("x-middleware-rewrite")!).pathname,
      "/demo-sites/salon/book",
    );

    assert.equal(
      proxy(request("console.demo.example", "/api/demos")).status,
      404,
    );

    assert.equal(
      proxy(request("admin.other.example.attacker.test", "/api/demos")).status,
      404,
    );

    assert.equal(
      proxy(request("salon.demo.example", "/console/api/demos")).status,
      404,
    );
  } finally {
    delete process.env.CONSOLE_ORIGIN;
  }
});

test("rejects an invalid configured console origin", () => {
  process.env.CONSOLE_ORIGIN = "not a valid origin";
  try {
    assert.equal(
      proxy(new NextRequest("https://console.demo.example/api/demos")).status,
      503,
    );
  } finally {
    delete process.env.CONSOLE_ORIGIN;
  }
});

test("rewrites console and prospect hosts into distinct internal paths", () => {
  const consoleResponse = proxy(
    new NextRequest("https://console.demo.example/api/demos", {
      headers: { host: "console.demo.example" },
    }),
  );

  assert.equal(
    new URL(consoleResponse.headers.get("x-middleware-rewrite")!).pathname,
    "/console/api/demos",
  );

  for (const path of ["/api/openapi.json", "/public/assets/123"]) {
    const response = proxy(
      new NextRequest(`https://console.demo.example${path}`, {
        headers: { host: "console.demo.example" },
      }),
    );

    assert.equal(
      new URL(response.headers.get("x-middleware-rewrite")!).pathname,
      `/console${path}`,
    );
  }

  const demoResponse = proxy(
    new NextRequest("http://127.0.0.1:3010/book", {
      headers: { host: "acme.demo.example:3010" },
    }),
  );

  assert.equal(
    new URL(demoResponse.headers.get("x-middleware-rewrite")!).pathname,
    "/demo-sites/acme/book",
  );
});

test("serves phone country flag sprites without rewriting them", () => {
  for (const host of [
    "localhost:3010",
    "console.demo.example",
    "acme.demo.example",
  ]) {
    for (const path of ["/flags.png", "/flags@2x.png"]) {
      const response = proxy(
        new NextRequest(`http://${host}${path}`, { headers: { host } }),
      );

      assert.equal(response.status, 200);
      assert.equal(response.headers.get("x-middleware-rewrite"), null);
    }
  }
});

test("rejects direct access to internal paths and unrelated hosts", () => {
  for (const url of [
    "https://acme.demo.example/console/api/demos",
    "https://acme.demo.example/demo-sites/other",
    "https://other.example/other",
  ]) {
    assert.equal(proxy(new NextRequest(url)).status, 404);
  }
});

test("responds to the base domain root while preserving subdomain routes", async () => {
  const request = (host: string, path = "/") =>
    new NextRequest(`https://${host}${path}`, { headers: { host } });

  const root = proxy(request("demo.example"));
  assert.equal(root.status, 200);
  assert.equal(await root.text(), "ok");
  assert.equal(proxy(request("demo.example", "/other")).status, 404);
  const upstream = proxy(request("console:3010"));
  assert.equal(upstream.status, 200);
  assert.equal(await upstream.text(), "ok");
  assert.equal(proxy(request("other.example", "/other")).status, 404);
  const consoleRoot = proxy(request("console.demo.example"));
  assert.equal(
    new URL(consoleRoot.headers.get("x-middleware-rewrite")!).pathname,
    "/console",
  );

  const prospectRoot = proxy(request("acme.demo.example"));
  assert.equal(
    new URL(prospectRoot.headers.get("x-middleware-rewrite")!).pathname,
    "/demo-sites/acme",
  );
});

test("routes localhost console and demo paths only in development", () => {
  const mutableEnv = process.env as Record<string, string | undefined>;
  const environment = mutableEnv.NODE_ENV;
  const domain = process.env.DEMO_BASE_DOMAIN;
  mutableEnv.NODE_ENV = "development";
  delete process.env.DEMO_BASE_DOMAIN;
  try {
    const local = (path: string) =>
      new NextRequest(`http://localhost:3010${path}`, {
        headers: { host: "localhost:3010" },
      });

    assert.equal(
      proxy(local("/console")).headers.get("x-middleware-rewrite"),
      null,
    );

    assert.equal(
      proxy(local("/console/api/demos")).headers.get("x-middleware-rewrite"),
      null,
    );

    assert.equal(
      new URL(
        proxy(local("/fonts/preview/inter-abc12345.png")).headers.get(
          "x-middleware-rewrite",
        )!,
      ).pathname,
      "/console/fonts/preview/inter-abc12345.png",
    );

    const response = proxy(local("/acme/book?source=email"));
    const rewritten = new URL(response.headers.get("x-middleware-rewrite")!);
    assert.equal(rewritten.pathname, "/demo-sites/acme/book");
    assert.equal(rewritten.searchParams.get("source"), "email");
    assert.equal(proxy(local("/demo-sites/acme")).status, 404);
    assert.equal(
      new URL(proxy(local("/")).headers.get("location")!).pathname,
      "/console",
    );

    assert.equal(consoleBasePath("localhost:3010"), "/console");
    assert.equal(
      demoUrl("http://localhost:3010", "acme"),
      "http://localhost:3010/acme",
    );

    assert.equal(isLocalDevelopmentHost("localhost.evil.example"), false);
    mutableEnv.NODE_ENV = "production";
    assert.equal(isLocalDevelopmentHost("localhost"), false);
    assert.equal(proxy(local("/")).status, 200);
    process.env.DEMO_BASE_DOMAIN = "demo.example";
    assert.equal(proxy(local("/")).status, 200);
    assert.equal(proxy(local("/console")).status, 404);
  } finally {
    if (environment === undefined) delete mutableEnv.NODE_ENV;
    else mutableEnv.NODE_ENV = environment;

    if (domain === undefined) delete process.env.DEMO_BASE_DOMAIN;
    else process.env.DEMO_BASE_DOMAIN = domain;
  }
});

test("keeps deployed demo links on their own subdomains", () => {
  assert.equal(
    demoUrl("https://console.demo.example", "acme"),
    "https://acme.demo.example/",
  );

  assert.equal(consoleBasePath("console.demo.example"), "");
  assert.equal(
    demoUrl(
      "https://admin.other.example:8443",
      "acme",
      "demo.example",
      "https://demo.example:444",
    ),
    "https://acme.demo.example:444/",
  );

  assert.equal(
    demoUrl("https://admin.other.example", "acme", "demo.example"),
    "https://acme.demo.example/",
  );
});
