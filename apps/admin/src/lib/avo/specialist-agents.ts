import { createAvoAgentToolDeps as createSharedAgentToolDeps } from "@hacado/avo-runtime/specialist-agents";
import { runSiteLook } from "./site-look";

export function createAvoAgentToolDeps(
  input: Parameters<typeof createSharedAgentToolDeps>[0],
) {
  return createSharedAgentToolDeps({ ...input, runSiteLook });
}
