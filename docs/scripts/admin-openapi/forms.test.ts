import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { requestActionSchema } from "../../../packages/app-store/src/apps/forms/models/app";

const document = JSON.parse(
  readFileSync(resolve(__dirname, "../../public/openapi/forms/schema.json"), "utf8"),
);

test("Forms API actions describe the real dispatcher and their response schemas", () => {
  const operation = document.paths["/api/apps/{id}/process"].post;
  const actions = document["x-hacado-actions"] as Array<{
    name: string;
    request: string;
    response: string;
  }>;
  assert.equal(actions.length, 5);
  assert.equal(
    operation.requestBody.content["application/json"].schema.oneOf.length,
    actions.length,
  );
  for (const action of actions) {
    const schema = document.components.schemas[action.request];
    assert.equal(schema.properties.type.const, action.name);
    assert.ok(schema.required.includes("type"));
    assert.ok(document.components.schemas[action.response]);
  }
  assert.ok(
    requestActionSchema.safeParse({ type: "forms-get-forms", query: {} })
      .success,
  );
  assert.ok(
    requestActionSchema.safeParse({
      type: "forms-get-form",
      id: "507f1f77bcf86cd799439011",
    }).success,
  );
  assert.equal(
    actions.find((action) => action.name === "forms-delete-form")?.response,
    "boolean",
  );
  assert.ok(document.components.schemas.FormListResponse.properties.items);
});

test("all Forms API local references resolve", () => {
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
