import assert from "node:assert/strict";
import { test } from "node:test";
import { untilAborted } from "./cancellation";

test("cancelling releases a worker even if generation never settles", async () => {
  const controller = new AbortController();
  const waiting = untilAborted(
    () => new Promise<never>(() => {}),
    controller.signal,
  );

  controller.abort();
  await assert.rejects(waiting, /cancelled/);
  let started = false;
  await assert.rejects(
    untilAborted(async () => {
      started = true;
    }, controller.signal),
    /cancelled/,
  );

  assert.equal(started, false);
});
