import type { AppTarget, ConnectedAppData } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import type { RequiredPermission, SessionUser } from "@hacado/types/users";
import { canAccessConnectedApp } from "@hacado/utils/app-access";

export type AppAiCapabilityAuth = {
  requiredPermission?: RequiredPermission;
  subscriptionFeature?: string;
};

export function defaultAppAiPermission(target: AppTarget): RequiredPermission {
  return target === "member"
    ? { resource: "app", action: "useUser" }
    : { resource: "app", action: "useCompany" };
}

export function resolveConnectedAppTarget(
  services: IServicesContainer,
  appName: string,
): AppTarget {
  return (
    services.connectedAppsService.getAppMetadata(appName)?.target ?? "company"
  );
}

export function resolveAppAiCapabilityAuth(
  target: AppTarget,
  auth?: AppAiCapabilityAuth,
): AppAiCapabilityAuth {
  return {
    requiredPermission:
      auth?.requiredPermission ?? defaultAppAiPermission(target),
    ...(auth?.subscriptionFeature
      ? { subscriptionFeature: auth.subscriptionFeature }
      : {}),
  };
}

export async function loadOwnerMemberIds(
  services: IServicesContainer,
): Promise<Set<string>> {
  const members = await services.teamService.getActiveMembers();
  return new Set(
    members
      .filter((member) => member.role === "owner")
      .map((member) => member._id),
  );
}

export function canAccessAppAiInstance(
  user: SessionUser | undefined,
  app: Pick<ConnectedAppData, "memberId">,
  target: AppTarget,
  ownerMemberIds: ReadonlySet<string>,
): boolean {
  if (!user) return true;

  return canAccessConnectedApp(
    user,
    { memberId: app.memberId, target },
    ownerMemberIds,
  );
}
