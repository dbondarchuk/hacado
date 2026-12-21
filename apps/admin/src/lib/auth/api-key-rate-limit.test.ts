import assert from "node:assert/strict";
import { test } from "node:test";
import { getApiKeyRateLimitError } from "./api-key-rate-limit";

test("API key throttling reports a retry delay in seconds", () => {
  assert.equal(
    getApiKeyRateLimitError({
      code: "RATE_LIMITED",
      details: { tryAgainIn: 1501 },
    })?.retryAfterSeconds,
    2,
  );

  assert.equal(
    getApiKeyRateLimitError({ code: "RATE_LIMITED" })?.retryAfterSeconds,
    60,
  );

  assert.equal(getApiKeyRateLimitError({ code: "INVALID_API_KEY" }), null);
});
