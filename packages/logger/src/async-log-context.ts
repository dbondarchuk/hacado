import { AsyncLocalStorage } from "node:async_hooks";
import type { LogContext } from "./log-context";

const key = Symbol.for("hacado.logger.async-context");
const globals = globalThis as typeof globalThis & {
  [key]?: AsyncLocalStorage<LogContext>;
};

const storage = (globals[key] ??= new AsyncLocalStorage<LogContext>());

export function runWithLogContext<T>(context: LogContext, run: () => T): T {
  return storage.run(context, run);
}
