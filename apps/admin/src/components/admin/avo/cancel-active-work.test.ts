import assert from "node:assert/strict";
import { test } from "node:test";
import { cancelActiveAvoWork } from "./cancel-active-work";

test("new chat aborts the active turn and waits for its cleanup", async () => {
  const turn = new AbortController();
  let finish!: () => void;
  const turnCompletion = new Promise<void>((resolve) => {
    finish = resolve;
  });

  let completed = false;
  const cancellation = cancelActiveAvoWork({ turn, turnCompletion }).then(
    () => {
      completed = true;
    },
  );

  assert.equal(turn.signal.aborted, true);
  await Promise.resolve();
  assert.equal(completed, false);
  finish();
  await cancellation;
  assert.equal(completed, true);
});

test("new chat cancels a reconnected task and stops recovery", async () => {
  const originalFetch = globalThis.fetch;
  const recoveryAbort = new AbortController();
  const requests: unknown[] = [];
  globalThis.fetch = (async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return Response.json({ ok: true });
  }) as typeof fetch;

  try {
    await cancelActiveAvoWork({
      recoveredTaskId: "task-1",
      recoveryAbort,
      recoveryCompletion: Promise.resolve(),
    });

    assert.deepEqual(requests, [{ operation: "cancel", id: "task-1" }]);
    assert.equal(recoveryAbort.signal.aborted, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
