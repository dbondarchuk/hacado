import type { AppTarget } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import {
  canAccessConnectedApp,
  filterConnectedAppsForUser,
} from "@hacado/utils/app-access";

async function owners(services: IServicesContainer) {
  return new Set(
    (await services.teamService.getActiveMembers())
      .filter((m) => m.role === "owner")
      .map((m) => m._id),
  );
}

function withAppTarget<T extends { name: string }>(
  services: IServicesContainer,
  app: T,
): T & { target: AppTarget } {
  return {
    ...app,
    target:
      services.connectedAppsService.getAppMetadata(app.name)?.target ??
      "company",
  };
}

export async function getAccessibleConnectedApps(
  services: IServicesContainer,
  user: SessionUser,
) {
  return filterConnectedAppsForUser(
    user,
    (await services.connectedAppsService.getApps()).map((app) =>
      withAppTarget(services, app),
    ),
    await owners(services),
  );
}

export async function assertCanAccessConnectedApp(
  services: IServicesContainer,
  appId: string,
  user: SessionUser,
) {
  const app = await services.connectedAppsService.getAppStatus(appId);
  if (
    !canAccessConnectedApp(
      user,
      withAppTarget(services, app),
      await owners(services),
    )
  ) {
    throw new Error("Forbidden");
  }

  return app;
}
