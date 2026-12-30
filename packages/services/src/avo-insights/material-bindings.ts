import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInsight,
  InsightAccess,
  InsightAsset,
  InsightMaterialBinding,
  InsightMaterialReference,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import type { IAvoInsightsService } from "@hacado/types/services";
import { hasUnavailableRequiredTemplateResource } from "@hacado/utils/template-resources";
import { DateTime } from "luxon";
import { createHash } from "node:crypto";
import {
  coreTemplateResourceProviders,
  resolveTemplateResourceProvider,
} from "../template-resources";
import { getInsightMaterialProvider } from "./app-materials";
import {
  requiresInsightTemplateVariable,
  usesInsightTemplateVariable,
} from "./template-variables";

export type ResolvedMaterialBinding = {
  binding: InsightMaterialBinding;
  arguments: Record<string, unknown>;
};

function validateBindingRoots(roots: string[], guard?: string, link?: string) {
  if (
    !roots.length ||
    new Set(roots).size !== roots.length ||
    (guard && !roots.includes(guard)) ||
    (link && !roots.includes(link)) ||
    roots.some(
      (root) =>
        !/^[A-Za-z_][A-Za-z0-9_]*$/.test(root) ||
        ["__proto__", "constructor", "prototype"].includes(root),
    )
  ) {
    throw new Error("Invalid material binding definition");
  }
}

type BindingContext = {
  service: IAvoInsightsService;
  access: InsightAccess;
  insight: AvoInsight;
  preparation: InsightPreparation;
  customerId?: string;
};

type CoreProvider = {
  provider: string;
  asset: string;
  roots: string[];
  resourceId: (context: BindingContext) => string | undefined;
  resolve: (
    context: BindingContext,
    id: string,
  ) => Promise<{ arguments: Record<string, unknown>; version: string }>;
  initialize: (
    context: BindingContext,
    id: string,
  ) => Promise<{ arguments: Record<string, unknown>; version: string }>;
};

async function hasPreparedCoreMaterial(
  context: BindingContext,
  asset: string,
  resourceId: string,
) {
  for await (const preparation of context.service.iteratePreparations(
    context.insight._id,
    context.access,
  )) {
    if (
      preparation.asset === asset &&
      preparation.status === "ready" &&
      preparation.revision === context.insight.revision &&
      preparation.result?.id === resourceId
    ) {
      return true;
    }
  }

  return false;
}

// Core materials register here; app materials are resolved through their provider contract.
const coreProviders: Record<string, CoreProvider> = Object.fromEntries(
  coreTemplateResourceProviders.map((provider) => {
    const { definition } = provider;
    const resolve = (
      { service, access, customerId }: BindingContext,
      id: string,
    ) =>
      resolveTemplateResourceProvider(
        provider,
        { services: service.services, user: access.user, customerId },
        id,
      );

    return [
      `${definition.provider}\u0000${definition.asset}`,
      {
        provider: definition.provider,
        asset: definition.asset,
        roots: definition.roots,
        resourceId: ({ preparation }: BindingContext) =>
          preparation.materialBindings?.find(
            (item) =>
              item.provider === definition.provider &&
              item.asset === definition.asset,
          )?.resourceId,
        initialize: resolve,
        resolve: (context: BindingContext, id: string) => {
          const selected = context.preparation.materialBindings?.find(
            (item) =>
              item.provider === definition.provider &&
              item.asset === definition.asset,
          );

          if (selected?.resourceId !== id) {
            throw new Error(
              "The linked material changed; reopen the email draft",
            );
          }

          return resolve(context, id);
        },
      },
    ];
  }),
);

function canonical(value: unknown, ancestors = new Set<object>()): unknown {
  if (value === null) return ["null"];
  if (value === undefined) return ["undefined"];
  if (typeof value === "string" || typeof value === "boolean") {
    return [typeof value, value];
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return ["number", value];
  }

  if (value instanceof Date) return ["date", value.toISOString()];
  if (DateTime.isDateTime(value)) {
    return ["datetime", value.toISO(), value.zoneName];
  }

  if (!value || typeof value !== "object") {
    throw new Error("Invalid material arguments");
  }

  if (ancestors.has(value)) throw new Error("Cyclic material arguments");

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      return ["array", value.map((item) => canonical(item, ancestors))];
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error("Invalid material arguments");
    }

    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => [key, canonical(item, ancestors)]);

    return ["object", entries];
  } finally {
    ancestors.delete(value);
  }
}

function revision(value: unknown) {
  return createHash("sha256")
    .update(JSON.stringify(canonical(value)))
    .digest("hex");
}

export function materialBindingFromArguments(
  provider: string,
  asset: string,
  resourceId: string,
  args: Record<string, unknown>,
  roots: string[],
  version?: string,
  contract?: { guard?: string; link?: string },
): ResolvedMaterialBinding {
  return {
    binding: {
      provider,
      asset,
      resourceId,
      revision: revision({ args, version, roots: [...roots].sort(), contract }),
    },
    arguments: args,
  };
}

export async function resolveMaterialBinding(
  context: BindingContext,
  ref: Pick<InsightMaterialBinding, "provider" | "asset" | "resourceId">,
): Promise<ResolvedMaterialBinding> {
  const logger = getLoggerFactory(
    "AvoInsightMaterials",
    context.service.organizationId,
  )("resolveBinding");

  logger.debug(
    {
      insightId: context.insight._id,
      preparationId: context.preparation._id,
      provider: ref.provider,
      asset: ref.asset,
    },
    "Resolving material binding",
  );

  const reject: (reason: string, message: string) => never = (
    reason,
    message,
  ) => {
    logger.debug(
      {
        insightId: context.insight._id,
        provider: ref.provider,
        asset: ref.asset,
        reason,
      },
      "Material binding rejected",
    );

    throw new Error(message);
  };

  const coreKey = `${ref.provider}\u0000${ref.asset}`;
  const core = Object.hasOwn(coreProviders, coreKey)
    ? coreProviders[coreKey]
    : undefined;

  if (core) {
    if (ref.asset !== core.asset) {
      reject("invalid_asset", "Invalid material binding");
    }

    if (
      !(
        await context.service.allowedAssets(context.insight, context.access)
      ).includes(ref.asset as InsightAsset)
    ) {
      reject("access_denied", "Material is no longer accessible");
    }

    if (!(await hasPreparedCoreMaterial(context, ref.asset, ref.resourceId))) {
      reject(
        "preparation_unavailable",
        "The linked material is no longer available",
      );
    }

    const value = await core.resolve(context, ref.resourceId);
    const current = materialBindingFromArguments(
      ref.provider,
      ref.asset,
      ref.resourceId,
      value.arguments,
      core.roots,
      value.version,
    );

    const selected = context.preparation.materialBindings?.find(
      (item) => item.provider === ref.provider && item.asset === ref.asset,
    );

    if (selected && !matchingBinding(selected, current.binding)) {
      reject(
        "revision_changed",
        "The linked material changed; prepare the email again",
      );
    }

    logger.debug(
      { provider: ref.provider, asset: ref.asset },
      "Core material binding resolved",
    );

    return current;
  }

  if (!ref.provider.startsWith("app:")) {
    reject("unknown_provider", "Unknown material provider");
  }

  const appId = ref.provider.slice(4);
  if (!appId || !ref.asset.startsWith(`app:${appId}:`)) {
    reject("invalid_asset", "Invalid material binding");
  }

  if (
    !context.access.accessibleAppIds.has(appId) ||
    !(
      await context.service.allowedAssets(context.insight, context.access)
    ).includes(ref.asset as InsightAsset)
  ) {
    reject("access_denied", "Material is no longer accessible");
  }

  let linked = false;
  for await (const preparation of context.service.iteratePreparations(
    context.insight._id,
    context.access,
  )) {
    if (
      preparation.asset === ref.asset &&
      preparation.revision === context.insight.revision &&
      preparation.status === "ready" &&
      preparation.result?.id === ref.resourceId &&
      preparation.result.data?.appId === appId
    ) {
      linked = true;
      break;
    }
  }

  if (!linked) {
    reject(
      "preparation_unavailable",
      "The linked material is no longer available",
    );
  }

  const { app, provider } = await getInsightMaterialProvider(
    context.service.services,
    appId,
    ref.asset as InsightAsset,
  );

  const definition = (
    provider.getInsightMaterialAssetsForInsight?.(app, context.insight) ??
    provider.getInsightMaterialAssets(app)
  ).find((item) => item.asset === ref.asset);

  const roots = definition?.bindingArgumentRoots ?? [];
  validateBindingRoots(
    roots,
    definition?.bindingGuardRoot,
    definition?.bindingLinkRoot,
  );

  if (!provider.resolveInsightMaterialBinding) {
    reject("resolver_missing", "Invalid material binding definition");
  }

  const value = await provider.resolveInsightMaterialBinding(
    app,
    ref.asset as InsightAsset,
    ref.resourceId,
    context.insight,
  );

  if (
    !value ||
    Object.keys(value.arguments).some((key) => !roots.includes(key))
  ) {
    reject(
      "provider_value_unavailable",
      "The linked material is no longer available",
    );
  }

  if (definition?.bindingLinkRoot) {
    try {
      const url = value.arguments[definition.bindingLinkRoot];
      if (
        typeof url !== "string" ||
        !["http:", "https:"].includes(new URL(url).protocol)
      ) {
        throw new Error();
      }
    } catch {
      reject(
        "invalid_link",
        "The linked material changed or expired; review it before sending",
      );
    }
  }

  const current = materialBindingFromArguments(
    ref.provider,
    ref.asset,
    ref.resourceId,
    value.arguments,
    roots,
    value.version,
    { guard: definition?.bindingGuardRoot, link: definition?.bindingLinkRoot },
  );

  const selected = context.preparation.materialBindings?.find(
    (item) => item.provider === ref.provider && item.asset === ref.asset,
  );

  if (selected && !matchingBinding(selected, current.binding)) {
    reject(
      "revision_changed",
      "The linked material changed; prepare the email again",
    );
  }

  logger.debug(
    { provider: ref.provider, asset: ref.asset },
    "App material binding resolved",
  );

  return current;
}

export async function captureMaterialBindings(
  context: BindingContext,
  references: InsightMaterialReference[],
) {
  const logger = getLoggerFactory(
    "AvoInsightMaterials",
    context.service.organizationId,
  )("captureBindings");

  logger.debug(
    { insightId: context.insight._id, count: references.length },
    "Capturing selected material bindings",
  );

  const result: ResolvedMaterialBinding[] = [];
  const seen = new Set<string>();
  for (const ref of references) {
    const key = `${ref.provider}\u0000${ref.asset}`;
    if (seen.has(key)) {
      logger.debug(
        {
          provider: ref.provider,
          asset: ref.asset,
          reason: "duplicate_selection",
        },
        "Material binding rejected",
      );

      throw new Error("Duplicate material selection");
    }

    seen.add(key);
    const coreKey = `${ref.provider}\u0000${ref.asset}`;
    const core = Object.hasOwn(coreProviders, coreKey)
      ? coreProviders[coreKey]
      : undefined;

    if (core) {
      if (ref.asset !== core.asset) {
        logger.debug(
          { provider: ref.provider, asset: ref.asset, reason: "invalid_asset" },
          "Material binding rejected",
        );

        throw new Error("Invalid material binding");
      }

      if (
        !(
          await context.service.allowedAssets(context.insight, context.access)
        ).includes(ref.asset as InsightAsset)
      ) {
        logger.debug(
          { provider: ref.provider, asset: ref.asset, reason: "access_denied" },
          "Material binding rejected",
        );

        throw new Error("Material is no longer accessible");
      }

      if (
        !(await hasPreparedCoreMaterial(context, ref.asset, ref.resourceId))
      ) {
        logger.debug(
          {
            provider: ref.provider,
            asset: ref.asset,
            reason: "preparation_unavailable",
          },
          "Material binding rejected",
        );

        throw new Error("The linked material is no longer available");
      }

      const value = await core.initialize(context, ref.resourceId);
      result.push(
        materialBindingFromArguments(
          ref.provider,
          ref.asset,
          ref.resourceId,
          value.arguments,
          core.roots,
          value.version,
        ),
      );
    } else {
      result.push(await resolveMaterialBinding(context, ref));
    }
  }

  mergeBindingArguments(result);
  logger.debug(
    { insightId: context.insight._id, count: result.length },
    "Material bindings captured",
  );

  return result.map((entry) => entry.binding);
}

export async function collectEmailBindings(
  context: BindingContext,
  content: unknown,
  includeUnused = false,
): Promise<ResolvedMaterialBinding[]> {
  const logger = getLoggerFactory(
    "AvoInsightMaterials",
    context.service.organizationId,
  )("collectBindings");

  logger.debug(
    {
      insightId: context.insight._id,
      preparationId: context.preparation._id,
      includeUnused,
    },
    "Collecting email material bindings",
  );

  const result: ResolvedMaterialBinding[] = [];
  for (const selected of context.preparation.materialBindings ?? []) {
    const coreKey = `${selected.provider}\u0000${selected.asset}`;
    const core = Object.hasOwn(coreProviders, coreKey)
      ? coreProviders[coreKey]
      : undefined;

    if (core && selected.asset !== core.asset) {
      throw new Error("Invalid material binding");
    }

    if (!core && !selected.provider.startsWith("app:")) {
      throw new Error("Unknown material provider");
    }

    if (
      selected.provider.startsWith("app:") &&
      !selected.asset.startsWith(`${selected.provider}:`)
    ) {
      throw new Error("Invalid material binding");
    }
  }

  for (const definition of Object.values(coreProviders)) {
    const provider = definition.provider;
    const id = definition.resourceId(context);
    const used = definition.roots.some((root) =>
      usesInsightTemplateVariable(content, root),
    );

    if (!used && !(includeUnused && id)) continue;

    if (!id) {
      if (
        !definition.roots.some((root) =>
          requiresInsightTemplateVariable(content, root),
        )
      ) {
        continue;
      }

      logger.debug(
        { provider, asset: definition.asset, reason: "selection_missing" },
        "Material binding rejected",
      );

      throw new Error("Select a linked material before sending this email");
    }

    try {
      result.push(
        await resolveMaterialBinding(context, {
          provider,
          asset: definition.asset,
          resourceId: id,
        }),
      );
    } catch (error) {
      if (
        used ||
        !includeUnused ||
        context.preparation.materialBindings?.some(
          (item) =>
            item.provider === provider && item.asset === definition.asset,
        )
      ) {
        throw error;
      }

      logger.debug(
        {
          provider,
          asset: definition.asset,
          reason: "optional_material_unavailable",
        },
        "Skipping material binding",
      );
    }
  }

  const allowed = new Set(
    await context.service.allowedAssets(context.insight, context.access),
  );

  const definitions = await context.service.materialDefinitions(
    context.access,
    context.insight,
  );

  if (
    hasUnavailableRequiredTemplateResource(
      content,
      definitions
        .filter((item) => allowed.has(item.asset))
        .map((item) => ({ roots: item.bindingArgumentRoots ?? [] })),
    )
  ) {
    throw new Error("A required template resource is unavailable");
  }

  for (const selected of context.preparation.materialBindings ?? []) {
    if (!selected.provider.startsWith("app:")) continue;

    const appId = selected.provider.slice(4);
    if (
      !context.access.accessibleAppIds.has(appId) ||
      !allowed.has(selected.asset as InsightAsset) ||
      !definitions.some(
        (item) =>
          item.asset === selected.asset && item.bindingArgumentRoots?.length,
      )
    ) {
      logger.debug(
        {
          provider: selected.provider,
          asset: selected.asset,
          reason: "access_denied",
        },
        "Material binding rejected",
      );

      throw new Error("Material is no longer accessible");
    }
  }

  for (const material of definitions) {
    const roots = material.bindingArgumentRoots ?? [];
    if (
      !allowed.has(material.asset) ||
      !roots.length ||
      !material.asset.startsWith("app:")
    ) {
      logger.debug(
        { asset: material.asset, reason: "not_applicable" },
        "Skipping material binding",
      );

      continue;
    }

    validateBindingRoots(
      roots,
      material.bindingGuardRoot,
      material.bindingLinkRoot,
    );

    const used = roots.some((root) =>
      usesInsightTemplateVariable(content, root),
    );

    if (!includeUnused && !used) continue;

    const appId = material.asset.split(":")[1]!;
    const selected = context.preparation.materialBindings?.find(
      (item) =>
        item.provider === `app:${appId}` && item.asset === material.asset,
    );

    let linked: InsightPreparation | undefined;
    for await (const candidate of context.service.iteratePreparations(
      context.insight._id,
      context.access,
    )) {
      if (
        candidate.asset === material.asset &&
        candidate.revision === context.insight.revision &&
        candidate.status === "ready" &&
        candidate.result?.id &&
        (!selected || candidate.result.id === selected.resourceId) &&
        candidate.result.data?.appId === appId
      ) {
        linked = candidate;
        break;
      }
    }

    if (!linked?.result?.id) {
      if (selected) {
        logger.debug(
          { asset: material.asset, reason: "selected_preparation_unavailable" },
          "Material binding rejected",
        );

        throw new Error("The linked material is no longer available");
      }

      if (
        !includeUnused &&
        roots.some((root) =>
          requiresInsightTemplateVariable(
            content,
            root,
            material.bindingGuardRoot ?? root,
          ),
        )
      ) {
        logger.debug(
          { asset: material.asset, reason: "required_preparation_unavailable" },
          "Material binding rejected",
        );

        throw new Error(
          `Create the linked material for {{${roots[0]}}} before sending`,
        );
      }

      logger.debug(
        { asset: material.asset, reason: "preparation_unavailable" },
        "Skipping material binding",
      );

      continue;
    }

    try {
      const entry = await resolveMaterialBinding(context, {
        provider: `app:${appId}`,
        asset: material.asset,
        resourceId: linked.result.id,
      });

      if (
        roots.some(
          (root) =>
            entry.arguments[root] == null &&
            requiresInsightTemplateVariable(
              content,
              root,
              material.bindingGuardRoot ?? root,
            ),
        )
      ) {
        logger.debug(
          { asset: material.asset, reason: "required_argument_unavailable" },
          "Material binding rejected",
        );

        throw new Error("A required material argument is unavailable");
      }

      result.push(entry);
    } catch (error) {
      if (used || !includeUnused || selected) throw error;

      logger.debug(
        { asset: material.asset, reason: "optional_material_unavailable" },
        "Skipping material binding",
      );
    }
  }

  mergeBindingArguments(result);
  logger.debug(
    { insightId: context.insight._id, count: result.length },
    "Email material bindings collected",
  );

  return result;
}

export function mergeBindingArguments(bindings: ResolvedMaterialBinding[]) {
  const merged: Record<string, unknown> = {};
  for (const binding of bindings) {
    for (const [key, value] of Object.entries(binding.arguments)) {
      if (Object.hasOwn(merged, key)) {
        throw new Error("Material template arguments conflict");
      }

      merged[key] = value;
    }
  }

  return merged;
}

export function matchingBinding(
  a: InsightMaterialBinding,
  b: InsightMaterialBinding,
) {
  return (
    a.provider === b.provider &&
    a.asset === b.asset &&
    a.resourceId === b.resourceId &&
    a.revision === b.revision
  );
}
