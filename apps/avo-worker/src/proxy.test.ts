import assert from "node:assert/strict";
import { test } from "node:test";
import { proxyRequestId } from "./proxy";

test("proxy extracts the originating Avo request ID without forwarding credentials", () => {
  assert.equal(
    proxyRequestId({
      "proxy-authorization": `Basic ${Buffer.from("avo-request-123:avo").toString("base64")}`,
    }),
    "avo-request-123",
  );

  assert.equal(proxyRequestId({}), undefined);
  assert.equal(
    proxyRequestId({ "proxy-authorization": "Bearer token" }),
    undefined,
  );

  assert.equal(
    proxyRequestId({
      "proxy-authorization": `Basic ${Buffer.from("bad request:avo").toString("base64")}`,
    }),
    undefined,
  );
});
