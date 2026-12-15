import assert from "node:assert/strict";
import test from "node:test";
import type { Page, Response } from "playwright";
import { isCloudflareChallenge } from "./challenge";

test("detects a Cloudflare challenge response before capture", async () => {
  const page = { evaluate: () => false } as unknown as Page;
  const challenged = {
    headers: () => ({ "cf-mitigated": "challenge" }),
  } as unknown as Response;

  assert.equal(await isCloudflareChallenge(page, challenged), true);
  assert.equal(await isCloudflareChallenge(page, null), false);

  const blocked = {
    headers: () => ({ "cf-ray": "abc123" }),
    status: () => 403,
  } as unknown as Response;

  assert.equal(await isCloudflareChallenge(page, blocked), true);
});
