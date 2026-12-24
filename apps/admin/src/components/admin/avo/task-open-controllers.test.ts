import assert from "node:assert/strict";
import { test } from "node:test";
import { createTaskOpenControllers } from "./task-open-controllers";

test("opening another task does not interrupt an active recovery", () => {
  const controllers = createTaskOpenControllers();
  const firstRequest = controllers.nextRequest();
  const recovery = controllers.startRecovery();

  const secondRequest = controllers.nextRequest();
  assert.equal(firstRequest.aborted, true);
  assert.equal(secondRequest.aborted, false);
  assert.equal(recovery.signal.aborted, false);

  controllers.dispose();
  assert.equal(secondRequest.aborted, true);
  assert.equal(recovery.signal.aborted, true);
});
