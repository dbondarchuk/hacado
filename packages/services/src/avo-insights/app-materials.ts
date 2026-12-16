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
  if (
    !(
      await eligibleInsightApps(services, "avo-insight-material-provider")
    ).some((a) => a._id === appId)
  )
    throw new Error("Content app is unavailable for this subscription");

  const installed = await services.connectedAppsService.getAppsByScope(
    "avo-insight-material-provider",
  );

  if (app.status !== "connected" || !installed.some((a) => a._id === appId))
    throw new Error("Content app is unavailable");

  const { service } =
    await services.connectedAppsService.getAppService<IAvoInsightMaterialProvider>(
      appId,
    );

  if (
    !service
      .getInsightMaterialAssets(app)
      .some((definition) => definition.asset === asset)
  )
    throw new Error("Material is unavailable for this app");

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

  return provider.saveInsightMaterial(app, asset, data, context);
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

  if (!provider.previewInsightMaterial)
    throw new Error("Preview is unavailable");

  return provider.previewInsightMaterial(app, asset, data);
}

export async function availableAppInsightActions(
  context: InsightDetectorContext,
  insight: InsightCandidate,
  access: InsightAccess,
) {
  const apps = await eligibleInsightApps(
    context.services,
    "avo-insight-action-provider",
  );

  return insight.actions.filter(
    (action): action is InsightAction & { kind: "app" } =>
      action.kind === "app" &&
      access.accessibleAppIds.has(action.appId) &&
      apps.some((app) => app._id === action.appId) &&
      (action.permissions ?? []).every((p) =>
        meetsRequiredPermission(access.user, p),
      ),
  );
}

export async function executeAppInsightAction(
  context: InsightDetectorContext,
  insight: InsightCandidate,
  action: InsightAction & { kind: "app" },
) {
  const apps = await eligibleInsightApps(
    context.services,
    "avo-insight-action-provider",
  );

  const app = apps.find(
    (app) => app._id === action.appId && insight.appIds.includes(app._id),
  );

  if (!app) throw new Error("Insight action is unavailable");

  const { service } =
    await context.services.connectedAppsService.getAppService<IAvoInsightActionProvider>(
      app._id,
    );

  if (!service.getInsightActionKinds().includes(action.appActionId))
    throw new Error("Insight action is unavailable");

  await service.executeInsightAction(app, action.appActionId, insight, context);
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
  )
    return [];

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
      if (!material.asset.startsWith(`app:${app._id}:`))
        throw new Error("App material must use its installation namespace");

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
