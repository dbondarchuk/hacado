import type { AppAIToolDefinition } from "@hacado/types/apps";
import type { RequiredPermission } from "@hacado/types/users";

export function withAppAiToolAuth(
  definition: AppAIToolDefinition,
  requiredPermission: RequiredPermission,
): AppAIToolDefinition {
  return {
    ...definition,
    auth: { requiredPermission },
  };
}

export function withAppAiToolsAuth(
  definitions: AppAIToolDefinition[],
  requiredPermission: RequiredPermission,
): AppAIToolDefinition[] {
  return definitions.map((definition) =>
    withAppAiToolAuth(definition, requiredPermission),
  );
}

export function withAppAiToolsAuthByName(
  definitions: AppAIToolDefinition[],
  permissions: Record<string, RequiredPermission>,
): AppAIToolDefinition[] {
  return definitions.map((definition) => {
    const requiredPermission = permissions[definition.name];

    if (!requiredPermission) {
      throw new Error(`Missing Avo tool permission for ${definition.name}`);
    }

    return withAppAiToolAuth(definition, requiredPermission);
  });
}
