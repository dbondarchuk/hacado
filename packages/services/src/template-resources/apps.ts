import { getLoggerFactory } from "@hacado/logger";
import type {
  ITemplateResourceProvider,
  TemplateResourceTarget,
} from "@hacado/types/apps";
import {
  getMinimumPlanTierForApp,
  meetsMinimumPlanTier,
} from "@hacado/types/billing";
import type { TemplateResourceDefinition } from "@hacado/types/communication";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { filterConnectedAppsForUser } from "@hacado/utils/app-access";
import { meetsRequiredPermission } from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import type { TemplateResourceProvider } from "./index";

export type AppTemplateResource = {
  definition: TemplateResourceDefinition;
  provider: TemplateResourceProvider;
  list: (query: { search?: string; page: number; limit: number }) => Promise<{
    items: Array<{ id: string; label: string }>;
    hasMore: boolean;
  }>;
};

/** Discover only connected, entitled app instances that the current member may use. */
export async function discoverAppTemplateResources(
  services: IServicesContainer,
  user: SessionUser,
  target: TemplateResourceTarget,
): Promise<AppTemplateResource[]> {
  const logger = getLoggerFactory(
    "TemplateResources",
    user.organizationId,
  )("discoverApps");

  logger.debug(
    { stage: "load_apps", hasAppointment: !!target.appointmentId },
    "Discovering app template resources",
  );

  const installed = await services.connectedAppsService.getAppsByScope(
    "template-resource-provider",
  );

  if (!installed.length) {
    logger.debug(
      { event: "function.return", reason: "no_providers", count: 0 },
      "App template resources discovered",
    );

    return [];
  }

  logger.debug(
    { stage: "load_members", count: installed.length },
    "Checking app resource access",
  );

  const members = await services.teamService.getActiveMembers();

  const owners = new Set(
    members
      .filter((member) => member.role === "owner")
      .map((member) => member._id),
  );

  const candidates = filterConnectedAppsForUser(
    user,
    installed.map((app) => ({
      ...app,
      target:
        services.connectedAppsService.getAppMetadata(app.name)?.target ??
        "company",
    })),
    owners,
  );

  const tier = user.subscriptionPlanTier;

  const result: AppTemplateResource[] = [];
  for (const candidate of candidates) {
    if (
      candidate.status !== "connected" ||
      !meetsMinimumPlanTier(
        tier,
        getMinimumPlanTierForApp(
          services.connectedAppsService.getAppMetadata(candidate.name),
        ),
      )
    ) {
      logger.debug(
        { appId: candidate._id, reason: "app_or_plan_unavailable" },
        "App template provider skipped",
      );

      continue;
    }

    const { app, service } =
      await services.connectedAppsService.getAppService<ITemplateResourceProvider>(
        candidate._id,
      );

    if (
      app.organizationId !== user.organizationId ||
      app.status !== "connected"
    ) {
      logger.warn(
        { appId: candidate._id, reason: "organization_or_status_changed" },
        "App template provider skipped",
      );

      continue;
    }

    const definitions = await service.getTemplateResourceDefinitions(
      app,
      target,
    );

    for (const definition of definitions) {
      if (
        definition.provider !== `app:${app._id}` ||
        !definition.asset.startsWith(`${definition.provider}:`) ||
        definition.permissions.some(
          (permission) => !meetsRequiredPermission(user, permission),
        ) ||
        (definition.feature && !canUseFeature(tier, definition.feature))
      ) {
        logger.debug(
          {
            appId: app._id,
            asset: definition.asset,
            reason: "definition_or_access_unavailable",
          },
          "App template resource skipped",
        );

        continue;
      }

      result.push({
        definition,
        provider: {
          definition,
          async resolve(_context, id) {
            const value = await service.resolveTemplateResource(
              app,
              definition.asset,
              id,
              target,
            );

            if (!value) {
              throw new Error("The selected resource is no longer available");
            }

            return value;
          },
        },
        list: (query) =>
          service.listTemplateResourceOptions(
            app,
            definition.asset,
            target,
            query,
          ),
      });
    }
  }

  logger.debug(
    { event: "function.return", count: result.length },
    "App template resources discovered",
  );

  return result;
}
