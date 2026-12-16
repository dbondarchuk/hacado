import { getLoggerFactory } from "@hacado/logger";
import type {
  AppScope,
  IAvoInsightActionProvider,
  IAvoInsightMaterialProvider,
} from "@hacado/types/apps";
import type {
  InsightAccess,
  InsightAction,
  InsightAsset,
  InsightCandidate,
  InsightDetectorContext,
  InsightMaterialDefinition,
} from "@hacado/types/avo-insights";
import {
  BillingPlanTier,
  getMinimumPlanTierForApp,
  meetsMinimumPlanTier,
} from "@hacado/types/billing";
import type { IServicesContainer } from "@hacado/types/services";
import { meetsRequiredPermission } from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import { resolvePlanTierFromOrganization } from "../billing/subscription-entitlements";

export async function getInsightMaterialProvider(
  services: IServicesContainer,
  appId: string,
  asset: InsightAsset,
) {
  const app = await services.connectedAppsService.getApp(appId);
  const logger = getLoggerFactory(
    "AvoInsightApps",
    app.organizationId,
  )("materialProvider");

  logger.debug(
    { event: "function.enter", appId, asset },
    "Checking insight material provider",
  );

  if (
    !(
      await eligibleInsightApps(services, "avo-insight-material-provider")
    ).some((a) => a._id === appId)
  ) {
    logger.warn(
      { appId, asset, reason: "subscription_unavailable" },
      "Insight material provider rejected",
    );

    throw new Error("Content app is unavailable for this subscription");
  }

  const installed = await services.connectedAppsService.getAppsByScope(
    "avo-insight-material-provider",
  );

  if (app.status !== "connected" || !installed.some((a) => a._id === appId)) {
    logger.warn(
      { appId, asset, reason: "app_unavailable" },
      "Insight material provider rejected",
    );

    throw new Error("Content app is unavailable");
  }

  const { service } =
    await services.connectedAppsService.getAppService<IAvoInsightMaterialProvider>(
      appId,
    );

  if (
    !service
      .getInsightMaterialAssets(app)
      .some((definition) => definition.asset === asset)
  ) {
    logger.warn(
      { appId, asset, reason: "asset_unsupported" },
      "Insight material provider rejected",
    );

    throw new Error("Material is unavailable for this app");
  }

  logger.debug(
    { event: "function.return", appId, asset },
    "Insight material provider available",
  );

  return { app, provider: service };
}

export async function savePreparedAppAsset(
  services: IServicesContainer,
  asset: InsightAsset,
  data: Record<string, unknown>,
  context?: Parameters<IAvoInsightMaterialProvider["saveInsightMaterial"]>[3],
) {
  const { app, provider } = await getInsightMaterialProvider(
    services,
    String(data.appId ?? ""),
    asset,
  );

  const logger = getLoggerFactory(
    "AvoInsightApps",
    app.organizationId,
  )("saveMaterial");

  logger.debug(
    {
      event: "function.enter",
      appId: app._id,
      asset,
      stage: "invoke_provider",
    },
    "Saving app insight material",
  );

  try {
    const result = await provider.saveInsightMaterial(
      app,
      asset,
      data,
      context,
    );

    logger.debug(
      { event: "function.return", appId: app._id, asset },
      "App insight material saved",
    );

    return result;
  } catch (error) {
    logger.error(
      { event: "function.error", err: error, appId: app._id, asset },
      "App insight material save failed",
    );

    throw error;
  }
}

export async function previewPreparedAppAsset(
  services: IServicesContainer,
  asset: InsightAsset,
  data: Record<string, unknown>,
) {
  const { app, provider } = await getInsightMaterialProvider(
    services,
    String(data.appId ?? ""),
    asset,
  );

  const logger = getLoggerFactory(
    "AvoInsightApps",
    app.organizationId,
  )("previewMaterial");

  if (!provider.previewInsightMaterial) {
    logger.warn(
      { appId: app._id, asset, reason: "preview_unsupported" },
      "App insight material preview rejected",
    );

    throw new Error("Preview is unavailable");
  }

  logger.debug(
    {
      event: "function.enter",
      appId: app._id,
      asset,
      stage: "invoke_provider",
    },
    "Previewing app insight material",
  );

  try {
    const result = await provider.previewInsightMaterial(app, asset, data);
    logger.debug(
      { event: "function.return", appId: app._id, asset },
      "App insight material previewed",
    );

    return result;
  } catch (error) {
    logger.error(
      { event: "function.error", err: error, appId: app._id, asset },
      "App insight material preview failed",
    );

    throw error;
  }
}

export async function availableAppInsightActions(
  context: InsightDetectorContext,
  insight: InsightCandidate,
  access: InsightAccess,
) {
  const logger = getLoggerFactory(
    "AvoInsightApps",
    context.organizationId,
  )("availableActions");

  const apps = await eligibleInsightApps(
    context.services,
    "avo-insight-action-provider",
  );

  const available = insight.actions.filter(
    (action): action is InsightAction & { kind: "app" } =>
      action.kind === "app" &&
      access.accessibleAppIds.has(action.appId) &&
      apps.some((app) => app._id === action.appId) &&
      (action.permissions ?? []).every((p) =>
        meetsRequiredPermission(access.user, p),
      ),
  );

  logger.debug(
    {
      detectorId: insight.detectorId,
      actionCount: insight.actions.length,
      availableCount: available.length,
    },
    "Insight app actions checked",
  );

  return available;
}

export async function executeAppInsightAction(
  context: InsightDetectorContext,
  insight: InsightCandidate,
  action: InsightAction & { kind: "app" },
) {
  const logger = getLoggerFactory(
    "AvoInsightApps",
    context.organizationId,
  )("executeAction");

  logger.debug(
    {
      event: "function.enter",
      detectorId: insight.detectorId,
      appId: action.appId,
      actionId: action.appActionId,
    },
    "Insight app action requested",
  );

  const apps = await eligibleInsightApps(
    context.services,
    "avo-insight-action-provider",
  );

  const app = apps.find(
    (app) => app._id === action.appId && insight.appIds.includes(app._id),
  );

  if (!app) {
    logger.warn(
      {
        appId: action.appId,
        actionId: action.appActionId,
        reason: "app_unavailable",
      },
      "Insight app action rejected",
    );

    throw new Error("Insight action is unavailable");
  }

  const { service } =
    await context.services.connectedAppsService.getAppService<IAvoInsightActionProvider>(
      app._id,
    );

  if (!service.getInsightActionKinds().includes(action.appActionId)) {
    logger.warn(
      {
        appId: action.appId,
        actionId: action.appActionId,
        reason: "action_unsupported",
      },
      "Insight app action rejected",
    );

    throw new Error("Insight action is unavailable");
  }

  try {
    await service.executeInsightAction(
      app,
      action.appActionId,
      insight,
      context,
    );

    logger.debug(
      {
        event: "function.return",
        appId: action.appId,
        actionId: action.appActionId,
      },
      "Insight app action finished",
    );
  } catch (error) {
    logger.error(
      {
        event: "function.error",
        err: error,
        appId: action.appId,
        actionId: action.appActionId,
      },
      "Insight app action failed",
    );

    throw error;
  }
}

export async function eligibleInsightApps(
  services: IServicesContainer,
  scope: AppScope,
) {
  const org = await services.organizationService.getOrganization();
  if (
    !org ||
    (!org.feesExempt &&
      !["active", "trialing"].includes(org.polarSubscriptionStatus ?? ""))
  ) {
    return [];
  }

  const plan = resolvePlanTierFromOrganization(org) ?? BillingPlanTier.Free;
  return (await services.connectedAppsService.getAppsByScope(scope)).filter(
    (app) =>
      app.status === "connected" &&
      meetsMinimumPlanTier(
        plan,
        getMinimumPlanTierForApp(
          services.connectedAppsService.getAppMetadata(app.name),
        ),
      ),
  );
}

export async function insightMaterialCatalog(
  services: IServicesContainer,
  accessibleAppIds?: Set<string>,
  insight?: InsightCandidate,
) {
  const assets: InsightMaterialDefinition[] = [];
  const suggested: InsightAsset[] = [];
  const org = await services.organizationService.getOrganization();
  const plan = resolvePlanTierFromOrganization(org) ?? BillingPlanTier.Free;
  for (const app of await eligibleInsightApps(
    services,
    "avo-insight-material-provider",
  )) {
    if (accessibleAppIds && !accessibleAppIds.has(app._id)) continue;

    const { service } =
      await services.connectedAppsService.getAppService<IAvoInsightMaterialProvider>(
        app._id,
      );

    const contextual =
      insight && service.getInsightMaterialAssetsForInsight?.(app, insight);

    for (const material of contextual ??
      service.getInsightMaterialAssets(app)) {
      if (!material.asset.startsWith(`app:${app._id}:`)) {
        throw new Error("App material must use its installation namespace");
      }

      if (material.feature && !canUseFeature(plan, material.feature)) continue;

      assets.push(material);
      if (contextual) suggested.push(material.asset);
    }
  }

  return { definitions: assets, suggested };
}

export async function availableInsightMaterialAssets(
  services: IServicesContainer,
  accessibleAppIds?: Set<string>,
  insight?: InsightCandidate,
) {
  return (await insightMaterialCatalog(services, accessibleAppIds, insight))
    .definitions;
}
