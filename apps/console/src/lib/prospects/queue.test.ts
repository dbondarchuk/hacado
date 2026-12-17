/* eslint-disable turbo/no-undeclared-env-vars -- The main Redis variable must be ignored by prospect configuration. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { prospectsRedisConnection } from "./queue";

test("prospect Redis configuration is independent of the main Redis URL", () => {
  const previousProspects = process.env.PROSPECTS_REDIS_URL;
  const previousMain = process.env.REDIS_URL;
  try {
    process.env.REDIS_URL = "redis://main-redis:6379/1";
    process.env.PROSPECTS_REDIS_URL = "rediss://prospect-redis:6380/2";
    assert.deepEqual(prospectsRedisConnection(), {
      host: "prospect-redis",
      port: 6380,
      username: undefined,
      password: undefined,
      db: 2,
      tls: {},
    });

    delete process.env.PROSPECTS_REDIS_URL;
    assert.equal(prospectsRedisConnection().port, 6380);
    assert.equal(prospectsRedisConnection().host, "localhost");
  } finally {
    if (previousProspects === undefined) delete process.env.PROSPECTS_REDIS_URL;
    else process.env.PROSPECTS_REDIS_URL = previousProspects;

    if (previousMain === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = previousMain;
  }
});
