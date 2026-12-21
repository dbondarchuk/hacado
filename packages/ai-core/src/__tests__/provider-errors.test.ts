import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeProviderError } from "../provider/errors";

test("classifies a gateway connection failure wrapped by SDK retries", () => {
  const socket = new Error("other side closed");
  const transport = new Error("Cannot connect to API", { cause: socket });
  const gateway = Object.assign(
    new Error("Invalid error response format: Gateway request failed", {
      cause: transport,
    }),
    { statusCode: 500, isRetryable: true },
  );

  const retries = Object.assign(new Error("Failed after 3 attempts"), {
    lastError: gateway,
  });

  const result = normalizeProviderError(retries, "gateway");
  assert.equal(result.code, "timeout");
  assert.equal(result.retryable, true);
});

test("treats gateway server errors as retryable and rejects invalid requests", () => {
  const server = Object.assign(new Error("Invalid error response format"), {
    statusCode: 500,
  });

  assert.equal(normalizeProviderError(server).retryable, true);
  const badRequest = Object.assign(new Error("Invalid request"), {
    statusCode: 400,
  });

  assert.equal(normalizeProviderError(badRequest).code, "invalid_request");
  assert.equal(normalizeProviderError(badRequest).retryable, false);
});
