import type { AIToolsJobTool } from "@hacado/ai-tools";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import type { AvoAgentToolDeps } from "./agents";
import type { AvoChatRequest } from "./contracts";

export type * from "./contracts";

export type RunAvoOrchestratorInput = {
  requestId?: string;
  services: IServicesContainer;
  user: SessionUser;
  request: AvoChatRequest;
  signal?: AbortSignal;
  providerId?: string;
  onEvent?: (event: string, data: unknown) => void;
  /** On-demand specialist agents (platform + discovered apps). */
  agentDeps?: AvoAgentToolDeps;
  insightTools?: AIToolsJobTool[];
};
