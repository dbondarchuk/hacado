import { AvailableApps } from "@hacado/app-store";
import type {
  AppSensitiveGrants,
  AppSensitiveOperation,
} from "@hacado/types/apps";
import type { CriticalAction } from "@hacado/types/auth/sensitive-action";

export function getAppSensitiveGrants(
  appName: string | undefined | null,
): AppSensitiveGrants | undefined {
  if (!appName) return undefined;

  return AvailableApps[appName]?.sensitiveGrants;
}

export function appRequiresSensitiveGrant(
  appName: string | undefined | null,
  operation: AppSensitiveOperation,
): CriticalAction | undefined {
  return getAppSensitiveGrants(appName)?.[operation];
}
