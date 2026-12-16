import { getLoggerFactory } from "@hacado/logger";

type InspectionLifecycle = {
  signal: AbortSignal;
  requestId?: string;
  cancelled: () => Promise<boolean>;
  close: () => Promise<unknown>;
  timeoutMs?: number;
  pollIntervalMs?: number;
};

/** Closing Chromium interrupts evaluations even when the page's JS is stuck. */
export async function runInspectionWithDeadline<T>(
  options: InspectionLifecycle,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const logger = getLoggerFactory("AvoWorkerLifecycle", undefined, {
    requestId: options.requestId,
  })("runInspectionWithDeadline");

  const controller = new AbortController();
  let disposed = false;
  let rejectStopped!: (reason: Error) => void;
  const stopped = new Promise<never>((_resolve, reject) => {
    rejectStopped = reject;
  });

  const stop = (reason: Error) => {
    if (disposed || controller.signal.aborted) return;

    if (reason.name === "AbortError") {
      logger.debug("Stopping cancelled inspection");
    } else {
      logger.error({ err: reason }, "Stopping inspection before completion");
    }

    controller.abort(reason);
    rejectStopped(reason);
  };

  const onAbort = () =>
    stop(new DOMException("Inspection cancelled", "AbortError"));

  options.signal.addEventListener("abort", onAbort, { once: true });
  const timeout = setTimeout(
    () => stop(new Error("Inspection execution timed out")),
    options.timeoutMs ?? Number(process.env.AVO_INSPECTION_TIMEOUT_MS || 75000),
  );

  // Schedule the next check after the previous one finishes to avoid overlapping Redis calls.
  let poll: ReturnType<typeof setTimeout> | undefined;
  const checkCancellation = async () => {
    try {
      if (await options.cancelled()) onAbort();
    } catch (error) {
      stop(error instanceof Error ? error : new Error(String(error)));
    }

    if (!disposed && !controller.signal.aborted) {
      poll = setTimeout(checkCancellation, options.pollIntervalMs ?? 250);
    }
  };

  try {
    if (options.signal.aborted) onAbort();
    void checkCancellation();

    return await Promise.race([
      stopped,
      Promise.resolve().then(() => {
        controller.signal.throwIfAborted();
        return run(controller.signal);
      }),
    ]);
  } finally {
    disposed = true;
    clearTimeout(timeout);
    clearTimeout(poll);
    options.signal.removeEventListener("abort", onAbort);
    await options.close();
  }
}
