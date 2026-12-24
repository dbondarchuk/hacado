import assert from "node:assert/strict";
import { test } from "node:test";
import { canTransitionAvoTask, type AvoTaskStatus } from "./tasks";

test("only waiting tasks can resume, and terminal tasks cannot restart", () => {
  const statuses: AvoTaskStatus[] = [
    "running",
    "waiting_for_answer",
    "waiting_for_browser",
    "completed",
    "failed",
    "cancelled",
  ];

  for (const status of statuses) {
    assert.equal(
      canTransitionAvoTask(status, "running"),
      status === "waiting_for_answer" || status === "waiting_for_browser",
    );
  }

  for (const terminal of ["completed", "failed", "cancelled"] as const) {
    for (const next of statuses) {
      assert.equal(canTransitionAvoTask(terminal, next), false);
    }
  }
});

test("running tasks can pause or finish, and waiting tasks can be cancelled", () => {
  for (const next of [
    "waiting_for_answer",
    "waiting_for_browser",
    "completed",
    "failed",
    "cancelled",
  ] as const) {
    assert.equal(canTransitionAvoTask("running", next), true);
  }

  assert.equal(canTransitionAvoTask("waiting_for_answer", "cancelled"), true);
  assert.equal(canTransitionAvoTask("waiting_for_browser", "cancelled"), true);
});
