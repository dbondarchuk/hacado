import {
  eventSourceForAppDelivery,
  memberEventSource,
} from "@hacado/types/events";
import { strict as assert } from "node:assert";
import { test } from "node:test";

test("member events retain only safe API token attribution", () => {
  const apiKey = { id: "key-id", name: "Integration", preview: "hac_Ab" };
  const source = memberEventSource("member-id", { apiKey });
  if (source.actor !== "member") assert.fail("Expected a member event");
  assert.deepEqual(source.apiKey, apiKey);
  assert.deepEqual(eventSourceForAppDelivery(source, "app-id"), source);
  assert.equal(JSON.stringify(source).includes("hac_AbSecret"), false);
});
