"use client";

import type { AvoTaskUpdate } from "@hacado/avo-runtime/task-events";
import type { AvoTaskEvent, AvoTaskStatus } from "@hacado/avo-runtime/tasks";
import { subscribeAvoTaskUpdates } from "./task-updates";

export type AvoTaskSnapshot = {
  _id: string;
  conversationId: string;
  revision: number;
  browserClaimId?: string | null;
  browserClaimProposalId?: string | null;
  status: AvoTaskStatus;
  events: Array<
    Omit<AvoTaskEvent, "createdAt"> & { data: any; createdAt?: Date | string }
  >;
};

export async function getPersistentAvoTask(
  id: string,
  signal?: AbortSignal,
): Promise<AvoTaskSnapshot> {
  const response = await fetch(`/api/avo/tasks?id=${encodeURIComponent(id)}`, {
    signal,
    cache: "no-store",
  });

  if (!response.ok) throw new Error("Avo request failed");

  return (await response.json()).task as AvoTaskSnapshot;
}

/** Subscribe before reading the snapshot so events arriving during the read are not lost. */
export function watchAvoTask(input: {
  id: string;
  signal?: AbortSignal;
  onSnapshot: (task: AvoTaskSnapshot) => boolean | Promise<boolean>;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    let task: AvoTaskSnapshot | undefined;
    let closed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let catchup: ReturnType<typeof setInterval> | undefined;
    let processing = Promise.resolve();
    const pending: AvoTaskUpdate[] = [];

    let unsubscribe = () => {};
    const close = (error?: unknown) => {
      if (closed) return;

      closed = true;
      if (timer) clearTimeout(timer);
      if (catchup) clearInterval(catchup);
      unsubscribe();
      input.signal?.removeEventListener("abort", onAbort);
      if (error) reject(error);
      else resolve();
    };

    const onAbort = () => close(new DOMException("Aborted", "AbortError"));
    const run = (fn: () => Promise<void>) => {
      processing = processing.then(fn).catch(close);
    };

    const flush = async () => {
      if (!task || closed) return;

      for (const update of pending.splice(0)) {
        if (
          update.event &&
          !task.events.some((event) => event.id === update.event!.id)
        ) {
          task.events.push(update.event);
        }

        if (
          update.status &&
          (update.revision === undefined || update.revision >= task.revision)
        ) {
          task.status = update.status;
          if (update.revision !== undefined) task.revision = update.revision;
        }
      }

      if (await input.onSnapshot(task)) close();
    };

    const read = () =>
      run(async () => {
        if (closed) return;

        const snapshot = await getPersistentAvoTask(input.id, input.signal);
        if (closed) return;

        task = snapshot;
        await flush();
      });

    unsubscribe = subscribeAvoTaskUpdates((update) => {
      if (
        update.taskId !== input.id ||
        update.seen ||
        update.refreshBadge ||
        closed
      ) {
        return;
      }

      if (update.resync) {
        read();
        return;
      }

      pending.push(update);
      if (!timer) {
        timer = setTimeout(() => {
          timer = undefined;
          run(flush);
        }, 100);
      }
    }, read);

    // A worker can stop after saving a change but before publishing it.
    // Reconcile occasionally while a task is being watched, even if the stream stays open.
    catchup = setInterval(read, 60_000);
    input.signal?.addEventListener("abort", onAbort, { once: true });
    if (input.signal?.aborted) onAbort();
    else read();
  });
}
