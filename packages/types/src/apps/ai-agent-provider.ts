import type { AskUserRequest } from "../ai";
import type { RequiredPermission } from "../users/permissions";
import type { ConnectedAppData } from "./connected-app.data";

/** Descriptor returned by apps that declare `ai-agent-provider`. */
export type AIAgentDescriptor = {
  /** App-local id, e.g. "create-post" or "create-design". */
  id: string;
  label: string;
  /** When Avo / callers should choose this agent. */
  description: string;
  inputSchema?: Record<string, unknown>;
  /**
   * Same host gate as app AI tools. When omitted, listing/run defaults to
   * `app:useCompany` for company apps and `app:useUser` for member apps.
   */
  auth?: {
    requiredPermission?: RequiredPermission;
    subscriptionFeature?: string;
  };
};

export type AIAgentRunContext = {
  signal?: AbortSignal;
  onEvent?: (event: string, data: unknown) => void;
  language?: string;
  userId?: string;
  memberId?: string;
};

export type AIAgentRunResult =
  | {
      status: "completed";
      summary?: string;
      editHref?: string;
      id?: string;
      title?: string;
      data?: Record<string, unknown>;
    }
  | {
      status: "waiting_for_user";
      askUser: AskUserRequest;
      text?: string;
    }
  | { status: "error"; message: string };

/**
 * Implemented by connected apps that declare the `ai-agent-provider` scope.
 * Avo discovers agents at runtime — do not hardcode app names in core.
 */
export interface IAIAgentProvider {
  listAgents(appData: ConnectedAppData): Promise<AIAgentDescriptor[]>;

  runAgent(
    appData: ConnectedAppData,
    agentId: string,
    input: Record<string, unknown>,
    ctx?: AIAgentRunContext,
  ): Promise<AIAgentRunResult>;
}
