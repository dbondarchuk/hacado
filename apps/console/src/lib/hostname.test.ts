import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveDemoHostname } from "./hostname";

describe("prospect demo hostnames", () => {
  it("resolves a single demo label on its own configured domain", () => {
    assert.equal(
      resolveDemoHostname("Acme.Demo.Example:443", "demo.example"),
      "acme",
    );

    assert.equal(
      resolveDemoHostname("acme.demo.example.", "DEMO.EXAMPLE"),
      "acme",
    );
  });

  it("rejects reserved, nested and unrelated hosts", () => {
    for (const host of [
      "console.demo.example",
      "a.b.demo.example",
      "demo.example",
      "acme.demo.example.attacker.test",
      "acme.other.example",
      "-bad.demo.example",
    ]) {
      assert.equal(resolveDemoHostname(host, "demo.example"), null, host);
    }

    assert.equal(resolveDemoHostname("acme.demo.example", ""), null);
  });
});
