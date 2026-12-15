import assert from "node:assert/strict";
import { test } from "node:test";
import { runInspectionWithDeadline } from "./inspection-lifecycle";

test("deadline releases a stuck job and closes its browser", async () => {
  let closed = false;
  let signal: AbortSignal | undefined;
  await assert.rejects(
    runInspectionWithDeadline(
      {
        signal: new AbortController().signal,
        cancelled: async () => false,
        close: async () => {
          closed = true;
        },
        timeoutMs: 20,
      },
      async (jobSignal) => {
        signal = jobSignal;
        return new Promise<never>(() => {});
      },
    ),
    /execution timed out/,
  );

  assert.equal(closed, true);
  assert.equal(signal?.aborted, true);
});

test("Redis cancellation interrupts a running inspection", async () => {
  let cancelled = false;
  let closed = false;
  await assert.rejects(
    runInspectionWithDeadline(
      {
        signal: new AbortController().signal,
        cancelled: async () => cancelled,
        close: async () => {
          closed = true;
        },
        timeoutMs: 1000,
        pollIntervalMs: 5,
      },
      async () => {
        cancelled = true;
        return new Promise<never>(() => {});
      },
    ),
    { name: "AbortError" },
  );

  assert.equal(closed, true);
});

test("shutdown cancellation interrupts jobs and successful jobs clear their deadline", async () => {
  const controller = new AbortController();
  await assert.rejects(
    runInspectionWithDeadline(
      {
        signal: controller.signal,
        cancelled: async () => false,
        close: async () => {},
        timeoutMs: 1000,
      },
      async () => {
        controller.abort();
        return new Promise<never>(() => {});
      },
    ),
    { name: "AbortError" },
  );

  let successfulSignal: AbortSignal | undefined;
  assert.equal(
    await runInspectionWithDeadline(
      {
        signal: new AbortController().signal,
        cancelled: async () => false,
        close: async () => {},
        timeoutMs: 10,
      },
      async (signal) => {
        successfulSignal = signal;
        return "ok";
      },
    ),
    "ok",
  );

  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(successfulSignal?.aborted, false);
});
