import { AsyncLocalStorage } from "node:async_hooks";

import type { AvoAgentToolDeps } from "./agents";

const agentDepsStorage = new AsyncLocalStorage<AvoAgentToolDeps>();

/** Keep specialist agents available for the rest of this request, including editor turns. */
export function runWithAvoAgentDeps<T>(
  deps: AvoAgentToolDeps,
  run: () => T,
): T {
  return agentDepsStorage.run(deps, run);
}

export function currentAvoAgentDeps(): AvoAgentToolDeps | undefined {
  return agentDepsStorage.getStore();
}
