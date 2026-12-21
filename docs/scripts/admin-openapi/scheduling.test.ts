import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { requestActionSchema as busyActions } from "../../../packages/app-store/src/apps/busy-events/models";
import { requestActionSchema as weeklyActions } from "../../../packages/app-store/src/apps/weekly-schedule/models";

test("scheduling action schemas match their dispatchers and resolve references", () => {
  for (const [app, count] of [
    ["busy-events", 3],
    ["weekly-schedule", 7],
  ] as const) {
    const doc = JSON.parse(
      readFileSync(
        resolve(__dirname, `../../public/openapi/${app}/schema.json`),
        "utf8",
      ),
    );
    assert.equal(doc["x-hacado-actions"].length, count);
    for (const action of doc["x-hacado-actions"]) {
      assert.equal(
        doc.components.schemas[action.request].properties.type.const,
        action.name,
      );
      assert.ok(doc.components.schemas[action.response]);
    }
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
              doc,
            );
          assert.ok(target, `${app}: ${child}`);
        }
        visit(child);
      }
    };
    visit(doc);
  }
  assert.ok(
    busyActions.safeParse({ type: "get-weekly-busy-events", week: 10 }).success,
  );
  assert.ok(busyActions.safeParse({ type: "default" }).success);
  assert.ok(
    weeklyActions.safeParse({ type: "get-weekly-schedule", week: 10 }).success,
  );
  assert.ok(
    weeklyActions.safeParse({ type: "set-schedules", schedules: {} }).success,
  );
});
