"use client";

/** Stop the active turn and wait for local cleanup before replacing the conversation. */
export async function cancelActiveAvoWork(input: {
  turn?: AbortController | null;
  turnCompletion?: Promise<void> | null;
  recoveredTaskId?: string;
  recoveryAbort?: AbortController;
  recoveryCompletion?: Promise<void>;
}) {
  input.turn?.abort();
  if (input.recoveredTaskId) {
    await fetch("/api/avo/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ operation: "cancel", id: input.recoveredTaskId }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);
  }

  input.recoveryAbort?.abort();
  await input.recoveryCompletion;
  await input.turnCompletion;
}
