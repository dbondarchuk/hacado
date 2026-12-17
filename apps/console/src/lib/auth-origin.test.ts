import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveConsoleOrigin } from "./auth";

test("uses the request's localhost origin only in development", () => {
  const env = process.env as Record<string, string | undefined>;
  const originalMode = env.NODE_ENV;
  const originalOrigin = env.CONSOLE_ORIGIN;
  env.NODE_ENV = "development";
  env.CONSOLE_ORIGIN = "https://console.example.test";
  try {
    assert.equal(
      resolveConsoleOrigin(new Headers({ host: "localhost:3010" })),
      "http://localhost:3010",
    );

    assert.equal(
      resolveConsoleOrigin(new Headers({ host: "127.0.0.1:3011" })),
      "http://127.0.0.1:3011",
    );

    assert.equal(
      resolveConsoleOrigin(new Headers({ host: "localhost.evil.test" })),
      "https://console.example.test",
    );

    env.NODE_ENV = "production";
    assert.equal(
      resolveConsoleOrigin(new Headers({ host: "localhost:3010" })),
      "https://console.example.test",
    );
  } finally {
    if (originalMode === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = originalMode;

    if (originalOrigin === undefined) delete env.CONSOLE_ORIGIN;
    else env.CONSOLE_ORIGIN = originalOrigin;
  }
});
