export type LogContext = { requestId?: string; jobId?: string };
const key = Symbol.for("hacado.logger.async-context");
type ContextStorage = { getStore(): LogContext | undefined };

/** Reading context is browser-safe; only the worker installs async storage. */
export function readLogContext(): LogContext | undefined {
  return (globalThis as typeof globalThis & { [key]?: ContextStorage })[
    key
  ]?.getStore();
}
