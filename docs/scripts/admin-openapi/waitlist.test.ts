import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { requestActionSchema } from "../../../packages/app-store/src/apps/waitlist/models/app";

const document = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../public/openapi/waitlist/schema.json"),
    "utf8",
  ),
);
test("Waitlist actions use their tagged request and response schemas", () => {
  const actions = document["x-hacado-actions"] as Array<{
    name: string;
    request: string;
    response: string;
  }>;
  assert.equal(actions.length, 4);
  for (const action of actions) {
    const request = document.components.schemas[action.request];
    assert.equal(request.properties.type.const, action.name);
    assert.ok(document.components.schemas[action.response]);
  }
  assert.ok(
    requestActionSchema.safeParse({ type: "get-waitlist-entries", query: {} })
      .success,
  );
  assert.equal(
    actions.find((a) => a.name === "dismiss-waitlist-entries")?.response,
    "null",
  );
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      if (
        key === "$ref" &&
        typeof child === "string" &&
        child.startsWith("#/")
      ) {
        const target = child
          .slice(2)
          .split("/")
          .reduce(
            (current: any, part) =>
              current?.[part.replace(/~1/g, "/").replace(/~0/g, "~")],
            document,
          );
        assert.ok(target, `Unresolved reference: ${child}`);
      }
      visit(child);
    }
  };
  visit(document);
});
