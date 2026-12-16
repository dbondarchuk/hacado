import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("direct worker logs retain the Avo request ID", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `
    const {getLoggerFactory}=require('@hacado/logger');
    const logger=getLoggerFactory('AvoWorkerTest',undefined,{requestId:'avo-request-log-test'})('run');
    (async()=>{
      await logger.debug({event:'function.enter'},'Inspection started');
      await logger.debug({event:'function.progress'},'Screenshot captured');
      await logger.debug({event:'function.return'},'Inspection completed');
    })();
  `,
    ],
    { encoding: "utf8", env: { ...process.env, LOG_LEVEL: "debug" } },
  );

  assert.equal(result.status, 0, result.stderr);
  const events = result.stdout
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));

  assert.deepEqual(
    events.map((event) => event.event),
    ["function.enter", "function.progress", "function.return"],
  );

  assert.ok(
    events.every((event) => event.requestId === "avo-request-log-test"),
  );
});

test("nested services inherit request IDs without mixing concurrent worker jobs", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `
    const {getLoggerFactory}=require('@hacado/logger');
    const {runWithLogContext}=require('@hacado/logger/context');
    Promise.all(['first','second'].map(requestId=>runWithLogContext({requestId,jobId:'job-'+requestId},async()=>{
      await new Promise(resolve=>setTimeout(resolve,requestId==='first'?20:5));
      await getLoggerFactory('NestedStorage')('save').info({event:'saved'},'Saved');
    })));
  `,
    ],
    { encoding: "utf8", env: { ...process.env, LOG_LEVEL: "debug" } },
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
});

test("error logs redact Redis arguments and nested credentials while retaining diagnostics", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `
    const {getLoggerFactory}=require('@hacado/logger');
    const logger=getLoggerFactory('AvoWorkerTest',undefined,{requestId:'redaction-review'})('connect');
    const makeError=()=>Object.assign(new Error('WRONGPASS invalid username-password pair'),{
      command:{name:'auth',args:['avo-review','synthetic-review-secret']},
      password:'nested-review-password',secretKey:'nested-review-key'
    });
    logger.error({event:'function.error',err:makeError()},'Connection failed');
    logger.error({error:makeError()},'Connection failed');
    logger.error(makeError());
    logger.error({err:{cause:makeError()}},'Nested failure');
    logger.error({password:'root-review-password',secretKey:'root-review-key'},'Credentials rejected');
  `,
    ],
    { encoding: "utf8", env: { ...process.env, LOG_LEVEL: "debug" } },
  );

  assert.equal(result.status, 0, result.stderr);
  for (const secret of [
    "synthetic-review-secret",
    "nested-review-password",
    "nested-review-key",
    "root-review-password",
    "root-review-key",
  ]) {
    assert.ok(!result.stdout.includes(secret), `Logged credential: ${secret}`);
  }

  const events = result.stdout
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));

  assert.ok(events.every((event) => event.requestId === "redaction-review"));
  const failure = events.find((event) => event.event === "function.error");
  assert.equal(failure.err.command.name, "auth");
  assert.equal(failure.err.command.args, "[REDACTED]");
  assert.match(failure.err.message, /WRONGPASS/);
  assert.ok(failure.err.stack);
});
