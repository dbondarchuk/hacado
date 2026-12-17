import assert from "node:assert/strict";
import { test } from "node:test";
import { signInErrorMessage, signInRedirectUrl } from "./sign-in";

test("accepts a valid sign-in URL", async () => {
  const response = Response.json({ url: "https://identity.example/authorize" });
  assert.equal(
    await signInRedirectUrl(response),
    "https://identity.example/authorize",
  );
});

test("handles empty, non-JSON, and malformed authentication responses", async () => {
  for (const response of [
    new Response(null, { status: 404 }),
    new Response("Service unavailable", { status: 503 }),
    Response.json({ url: "javascript:alert(1)" }),
    Response.json({}),
  ]) {
    await assert.rejects(signInRedirectUrl(response), (error: unknown) => {
      const message = signInErrorMessage(error);
      assert.match(message, /couldn't start sign-in/i);
      assert.doesNotMatch(message, /JSON/i);
      return true;
    });
  }

  assert.match(
    signInErrorMessage(new TypeError("Failed to fetch")),
    /couldn't reach/i,
  );
});
