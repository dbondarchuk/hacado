import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("usage logs resolve the originating request even when the tracker loads before concurrent jobs", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `
        const {trackUsage} = require('@hacado/ai-core/usage');
        const {runWithLogContext} = require('@hacado/logger/context');
        Promise.all(['first', 'second'].map(requestId =>
          runWithLogContext({requestId, jobId: 'job-' + requestId}, async () => {
            await new Promise(resolve => setTimeout(resolve, requestId === 'first' ? 20 : 5));
            await trackUsage({
              organizationId: 'organization-' + requestId,
              builder: 'page', task: 'document_editing', provider: 'mock', model: 'mock',
              success: true, usage: {}, modelCalls: 1, toolCalls: 0,
              retries: 0, escalations: 0, durationMs: 1, timestamp: new Date().toISOString(),
            });
          })
        ));
      `,
    ],
    { encoding: "utf8", env: { ...process.env, LOG_LEVEL: "info" } },
  );

  assert.equal(result.status, 0, result.stderr);
  const events = result.stdout
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));

  assert.equal(events.length, 2);
  assert.deepEqual(
    new Set(events.map((event) => event.requestId)),
    new Set(["first", "second"]),
  );

  assert.ok(events.every((event) => event.jobId === "job-" + event.requestId));
  assert.ok(
    events.every(
      (event) => event.organizationId === "organization-" + event.requestId,
    ),
  );
});
