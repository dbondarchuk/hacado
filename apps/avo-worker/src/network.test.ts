import assert from "node:assert/strict";
import { test } from "node:test";
import { isPublicIp, validatePublicUrl } from "./network";

test("blocks private and reserved IPv4 and IPv6", () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.2.3",
    "169.254.169.254",
    "192.168.1.1",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
  ]) {
    assert.equal(isPublicIp(ip), false, ip);
  }

  for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) {
    assert.equal(isPublicIp(ip), true, ip);
  }
});

test("rejects unsupported or private URLs", async () => {
  for (const url of [
    "file:///etc/passwd",
    "http://localhost",
    "http://127.0.0.1",
    "https://user:password@example.com",
    "http://[::1]/",
  ]) {
    await assert.rejects(validatePublicUrl(url));
  }
});
