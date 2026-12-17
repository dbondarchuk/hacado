import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("worker loads Next.js environment files before startup", () => {
  const dir = mkdtempSync(join(tmpdir(), "console-worker-env-"));
  try {
    writeFileSync(
      join(dir, ".env"),
      "WORKER_TEST_BASE=base\nWORKER_TEST_PRIORITY=base\n",
    );

    writeFileSync(join(dir, ".env.local"), "WORKER_TEST_PRIORITY=local\n");
    writeFileSync(
      join(dir, ".env.production"),
      "WORKER_TEST_MODE=production\n",
    );

    writeFileSync(
      join(dir, ".env.development"),
      "WORKER_TEST_MODE=development\n",
    );

    const entry = resolve("src/worker-env.ts");
    const run = (
      mode: "development" | "production",
      override?: string,
      alreadyProcessed = false,
    ) => {
      const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: mode };
      delete env.WORKER_TEST_BASE;
      delete env.WORKER_TEST_PRIORITY;
      delete env.WORKER_TEST_MODE;
      if (alreadyProcessed) env.__NEXT_PROCESSED_ENV = "true";
      else delete env.__NEXT_PROCESSED_ENV;

      if (override) env.WORKER_TEST_PRIORITY = override;
      const script = `process.chdir(${JSON.stringify(dir)}); require(${JSON.stringify(entry)}); console.log(JSON.stringify([process.env.WORKER_TEST_BASE, process.env.WORKER_TEST_PRIORITY, process.env.WORKER_TEST_MODE]))`;
      return JSON.parse(
        execFileSync(process.execPath, ["--import", "tsx", "-e", script], {
          env,
          encoding: "utf8",
        }),
      );
    };

    assert.deepEqual(run("development"), ["base", "local", "development"]);
    assert.deepEqual(run("development", undefined, true), [
      "base",
      "local",
      "development",
    ]);

    assert.deepEqual(run("production", "process"), [
      "base",
      "process",
      "production",
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("worker fails before connecting to Redis when MongoDB is not configured", () => {
  const dir = mkdtempSync(join(tmpdir(), "console-worker-missing-env-"));
  try {
    const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: "development" };
    delete env.PROSPECTS_MONGODB_URI;
    delete env.__NEXT_PROCESSED_ENV;
    const entry = resolve("src/worker.ts");
    const script = `process.chdir(${JSON.stringify(dir)}); require(${JSON.stringify(entry)})`;
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", "-e", script],
      { env, encoding: "utf8", timeout: 5000 },
    );

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /PROSPECTS_MONGODB_URI is required/);
    assert.doesNotMatch(
      result.stderr,
      /Demo generation failed|Demo worker error/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("worker starts with settings loaded from its env file", () => {
  const dir = mkdtempSync(join(tmpdir(), "console-worker-start-"));
  try {
    writeFileSync(
      join(dir, ".env"),
      "PROSPECTS_MONGODB_URI=mongodb://127.0.0.1:27018\nPROSPECTS_REDIS_URL=redis://127.0.0.1:1\n",
    );

    const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: "development" };
    delete env.PROSPECTS_MONGODB_URI;
    delete env.PROSPECTS_REDIS_URL;
    delete env.__NEXT_PROCESSED_ENV;
    const entry = resolve("src/worker.ts");
    const script = `process.chdir(${JSON.stringify(dir)}); require(${JSON.stringify(entry)})`;
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", "-e", script],
      { env, encoding: "utf8", timeout: 4500 },
    );

    assert.match(result.stdout, /Demo worker error/);
    assert.match(result.stdout, /"event":"worker\.starting"/);
    assert.match(result.stdout, /"event":"worker\.error"/);
    assert.doesNotMatch(
      result.stdout + result.stderr,
      /PROSPECTS_MONGODB_URI is required/,
    );

    assert.doesNotMatch(
      result.stdout + result.stderr,
      /mongodb:\/\/127\.0\.0\.1:27018/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
