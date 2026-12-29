import type { AllKeys } from "@hacado/i18n";
import type { RequiredPermission } from "../users/permissions";
import type { ConnectedAppData } from "./connected-app.data";

/** Host UI progress metadata — not sent to the model. */
export type AppAIToolUiMeta = {
  label: string;
  /** Full i18n key for unnamespaced `useI18n()` (e.g. `app_blog_admin.ai.tools.loadingExistingPosts`). */
  labelKey?: AllKeys;
};

/** Tool definition shape for connected-app AI tools (matches ai-core AIToolDefinition). */
export type AppAIToolDefinition = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  ui?: AppAIToolUiMeta;
  /**
   * Higher preferred when this tool overlaps a platform/catalog flow.
   * Default 0. Host injects routingHint into turn context sorted by priority.
   */
  priority?: number;
  /** Short routing instruction when this tool should win over overlapping platform actions. */
  routingHint?: string;
  /** Optional tags for scope-gate / listing, e.g. ["giftCard.sale"]. */
  topics?: string[];
  /**
   * Same host gate as platform tools. When omitted, the session defaults to
   * `app:useCompany` for company apps and `app:useUser` for member apps.
   */
  auth?: {
    requiredPermission?: RequiredPermission;
    subscriptionFeature?: string;
  };
};

/**
 * Implemented by connected apps that declare the `ai-tools-provider` scope.
 * Session discovery prefixes tools as `app_{connectedAppId}__{name}`
 * (underscores only — provider tool names disallow dots).
 */
export interface IAIToolsProvider {
  listAITools(appData: ConnectedAppData): Promise<AppAIToolDefinition[]>;

  executeAITool(
    appData: ConnectedAppData,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown>;
}
