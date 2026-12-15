import assert from "node:assert/strict";
import test from "node:test";
import { classifyAvoFailure } from "./request-error";

test("maps request failures to safe user-facing reasons", () => {
  assert.equal(
    classifyAvoFailure(new Error("Rate limit exceeded")),
    "rateLimit",
  );

  assert.equal(classifyAvoFailure(new Error("Job timed out")), "timeout");
  assert.equal(
    classifyAvoFailure(new Error("AVO_CLOUDFLARE_CHALLENGE")),
    "blocked",
  );

  assert.equal(classifyAvoFailure(new Error("fetch failed")), "network");
  assert.equal(
    classifyAvoFailure(new Error("private database details")),
    "unknown",
  );
});
