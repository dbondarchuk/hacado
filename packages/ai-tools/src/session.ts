import type { AIToolDefinition } from "@hacado/ai-core/types";
import { getLoggerFactory } from "@hacado/logger";
import type { AppAIToolDefinition, IAIToolsProvider } from "@hacado/types/apps";
import type { SubscriptionFeature } from "@hacado/types/billing";
import type {
  SessionUser,
  TeamPermissionAction,
  TeamPermissionResource,
} from "@hacado/types/users";
import { hasPermission } from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import {
  canAccessAppAiInstance,
  loadOwnerMemberIds,
  resolveAppAiCapabilityAuth,
  resolveConnectedAppTarget,
} from "./app-tool-access";
import { PLATFORM_AI_TOOL_DEFINITIONS } from "./platform/definitions";
import { executePlatformTool } from "./platform/execute";
import type { AIToolsSession, CreateAIToolsSessionOptions } from "./types";

/** Provider tool names must match ^[a-zA-Z0-9_-]+$ (no dots). */
function prefixAppToolName(appId: string, toolName: string): string {
  return `app_${appId}__${toolName}`;
}

function parseAppToolName(
  name: string,
): { appId: string; toolName: string } | null {
  if (!name.startsWith("app_")) return null;

  const rest = name.slice("app_".length);
  const sep = rest.indexOf("__");
  if (sep <= 0 || sep === rest.length - 2) return null;

  return {
    appId: rest.slice(0, sep),
    toolName: rest.slice(sep + 2),
  };
}

function isToolAllowedForUser(
  definition: AIToolDefinition,
  user: SessionUser | undefined,
): boolean {
  const auth = definition.auth;
  if (!auth) return true;
  if (!user) return true;

  if (auth.requiredPermission) {
    const { resource, action } = auth.requiredPermission;
    if (
      !hasPermission(
        user,
        resource as TeamPermissionResource,
        action as TeamPermissionAction<TeamPermissionResource>,
      )
    ) {
      return false;
    }
  }

  if (auth.subscriptionFeature) {
    if (
      !canUseFeature(
        user.subscriptionPlanTier,
        auth.subscriptionFeature as SubscriptionFeature,
      )
    ) {
      return false;
    }
  }

  return true;
}

function toProviderToolDefinition(
  definition: AIToolDefinition,
): AIToolDefinition {
  const { auth: _auth, ...rest } = definition;
  return rest;
}

/** Routing preferences from tools that declare priority / routingHint. */
export type AIToolRoutingPreference = {
  tool: string;
  priority: number;
  routingHint: string;
  topics?: string[];
};

export function collectToolRoutingPreferences(
  definitions: AIToolDefinition[],
): AIToolRoutingPreference[] {
  return definitions
    .filter(
      (definition) =>
        Boolean(definition.routingHint?.trim()) ||
        (typeof definition.priority === "number" && definition.priority !== 0),
    )
    .map((definition) => ({
      tool: definition.name,
      priority: definition.priority ?? 0,
      routingHint: definition.routingHint?.trim() || "",
      ...(definition.topics?.length ? { topics: definition.topics } : {}),
    }))
    .filter((entry) => entry.routingHint)
    .sort((a, b) => b.priority - a.priority || a.tool.localeCompare(b.tool));
}

export function collectToolTopics(definitions: AIToolDefinition[]): string[] {
  const topics = new Set<string>();

  for (const definition of definitions) {
    for (const topic of definition.topics ?? []) {
      const trimmed = topic.trim();
      if (trimmed) topics.add(trimmed);
    }
  }

  return [...topics].sort();
}

export async function createAIToolsSession(
  options: CreateAIToolsSessionOptions,
): Promise<AIToolsSession> {
  const logger = getLoggerFactory("ai-tools")("createAIToolsSession");
  const { services, jobTools = [], signal, consumer, user } = options;

  logger.debug({ consumer }, "Creating AI tools session");

  const registeredDefinitions: AIToolDefinition[] = [
    ...PLATFORM_AI_TOOL_DEFINITIONS,
  ];

  const appExecutors = new Map<
    string,
    {
      appId: string;
      appName: string;
      toolName: string;
      execute: (args: Record<string, unknown>) => Promise<unknown>;
    }
  >();

  const jobExecutors = new Map<
    string,
    (args: Record<string, unknown>) => Promise<unknown>
  >();

  for (const jobTool of jobTools) {
    registeredDefinitions.push(jobTool.definition);
    jobExecutors.set(jobTool.definition.name, jobTool.execute);
  }

  const discoveredApps: Array<{
    appId: string;
    appName: string;
    tools: string[];
  }> = [];

  let ownerMemberIds: Set<string> | undefined;
  const getOwnerMemberIds = async () => {
    ownerMemberIds ??= await loadOwnerMemberIds(services);
    return ownerMemberIds;
  };

  await services.connectedAppsService.invokeAppsByScope<IAIToolsProvider, void>(
    "ai-tools-provider",
    async (app, service) => {
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      if (
        typeof service.listAITools !== "function" ||
        typeof service.executeAITool !== "function"
      ) {
        logger.warn(
          { appId: app._id, appName: app.name },
          "App declares ai-tools-provider but missing methods",
        );

        return;
      }

      const target = resolveConnectedAppTarget(services, app.name);
      if (
        !canAccessAppAiInstance(
          user,
          app,
          target,
          target === "member" ? await getOwnerMemberIds() : new Set(),
        )
      ) {
        logger.debug(
          { appId: app._id, appName: app.name, target },
          "Skipped app AI tools for inaccessible instance",
        );

        return;
      }

      const tools: AppAIToolDefinition[] = await service.listAITools(app);
      const registered: string[] = [];

      for (const tool of tools) {
        const fullName = prefixAppToolName(String(app._id), tool.name);
        registeredDefinitions.push({
          name: fullName,
          description: tool.description,
          inputSchema: tool.inputSchema,
          ui: tool.ui,
          auth: resolveAppAiCapabilityAuth(target, tool.auth),
          ...(typeof tool.priority === "number"
            ? { priority: tool.priority }
            : {}),
          ...(tool.routingHint?.trim()
            ? { routingHint: tool.routingHint.trim() }
            : {}),
          ...(tool.topics?.length ? { topics: tool.topics } : {}),
        });

        appExecutors.set(fullName, {
          appId: String(app._id),
          appName: app.name,
          toolName: tool.name,
          execute: (args) => service.executeAITool(app, tool.name, args),
        });

        registered.push(fullName);
      }

      discoveredApps.push({
        appId: String(app._id),
        appName: app.name,
        tools: registered,
      });

      logger.debug(
        {
          appId: app._id,
          appName: app.name,
          tools: registered,
        },
        "Registered app AI tools",
      );
    },
    { ignoreErrors: true },
  );

  const accessByName = new Map(
    registeredDefinitions.map((definition) => [definition.name, definition]),
  );

  const definitions = registeredDefinitions
    .filter((definition) => isToolAllowedForUser(definition, user))
    .map((definition) => toProviderToolDefinition(definition));

  logger.debug(
    {
      consumer,
      platform: PLATFORM_AI_TOOL_DEFINITIONS.length,
      job: jobTools.length,
      app: appExecutors.size,
      registered: registeredDefinitions.length,
      exposed: definitions.length,
      toolNames: definitions.map((definition) => definition.name),
      apps: discoveredApps,
    },
    "AI tools session ready",
  );

  return {
    definitions,
    async execute(name: string, args: Record<string, unknown>) {
      const executeLogger = getLoggerFactory("ai-tools")("execute");
      const started = Date.now();

      if (signal?.aborted) {
        executeLogger.warn({ tool: name }, "Tool execute aborted before start");
        throw new DOMException("Aborted", "AbortError");
      }

      const registered = accessByName.get(name);
      if (registered && !isToolAllowedForUser(registered, user)) {
        executeLogger.warn(
          { tool: name, consumer },
          "Tool execute denied by auth",
        );

        return { error: "Tool not available for this user." };
      }

      executeLogger.debug({ tool: name }, "Executing tool");

      try {
        let result: unknown;

        if (name.startsWith("platform_")) {
          result = await executePlatformTool(name, args, services, user);
        } else {
          const jobExecute = jobExecutors.get(name);
          if (jobExecute) {
            result = await jobExecute(args);
          } else {
            const appEntry = appExecutors.get(name);
            if (appEntry) {
              result = await appEntry.execute(args);
            } else {
              const parsed = parseAppToolName(name);
              result = parsed
                ? { error: `Unknown app tool: ${name}` }
                : { error: `Unknown tool: ${name}` };
            }
          }
        }

        executeLogger.debug(
          {
            tool: name,
            durationMs: Date.now() - started,
            hasError:
              Boolean(result) &&
              typeof result === "object" &&
              "error" in (result as object),
          },
          "Tool execute completed",
        );

        return result;
      } catch (error) {
        executeLogger.error(
          { err: error, tool: name, durationMs: Date.now() - started },
          "Tool execute failed",
        );

        throw error;
      }
    },
  };
}
