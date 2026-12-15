import type { AIToolDefinition } from "@hacado/ai-core/types";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";

export type AIToolsJobTool = {
  definition: AIToolDefinition;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
};

export type CreateAIToolsSessionOptions = {
  consumer: string;
  services: IServicesContainer;
  /**
   * When provided, tools with `auth.requiredPermission` / `auth.subscriptionFeature`
   * are excluded from the session and blocked on execute if access is missing.
   */
  user?: SessionUser;
  signal?: AbortSignal;
  jobTools?: AIToolsJobTool[];
};

export type AIToolsSession = {
  definitions: AIToolDefinition[];
  execute(name: string, args: Record<string, unknown>): Promise<unknown>;
};
