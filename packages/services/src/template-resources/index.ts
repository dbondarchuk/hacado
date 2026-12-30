import { getLoggerFactory } from "@hacado/logger";
import type {
  TemplateResourceDefinition,
  TemplateResourceReference,
} from "@hacado/types/communication";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { meetsRequiredPermission } from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import {
  hasUnavailableRequiredTemplateResource,
  requiresTemplateVariable,
  usesTemplateResource,
} from "@hacado/utils/template-resources";
import { discountTemplateResourceProvider } from "./discount";
export { discoverAppTemplateResources } from "./apps";

export type TemplateResourceContext = {
  services: IServicesContainer;
  user: SessionUser;
  customerId?: string;
  appointmentId?: string;
};

export class TemplateResourceAccessError extends Error {
  constructor(public readonly status: 402 | 403) {
    super("Template resource access is unavailable");
    this.name = "TemplateResourceAccessError";
  }
}

export type TemplateResourceResolution = {
  arguments: Record<string, unknown>;
  version: string;
};

export type TemplateResourceProvider = {
  definition: TemplateResourceDefinition;
  resolve: (
    context: TemplateResourceContext,
    id: string,
  ) => Promise<TemplateResourceResolution>;
  describeInsightMaterial?: (
    context: TemplateResourceContext,
    id: string,
  ) => Promise<{
    editHref?: string;
    summary?: string;
    data?: Record<string, unknown>;
  }>;
};

/** Register resource-specific behavior here; callers use the provider contract. */
export const coreTemplateResourceProviders: TemplateResourceProvider[] = [
  discountTemplateResourceProvider,
];

export function coreTemplateResourceProvider(provider: string, asset: string) {
  return coreTemplateResourceProviders.find(
    (item) =>
      item.definition.provider === provider && item.definition.asset === asset,
  );
}

export async function resolveTemplateResourceProvider(
  provider: TemplateResourceProvider,
  context: TemplateResourceContext,
  id: string,
) {
  const { definition } = provider;
  const user = context.user;
  const tier = user.subscriptionPlanTier;

  const denied = definition.permissions.some(
    (permission) => !meetsRequiredPermission(user, permission),
  );

  const unavailable =
    !!definition.feature && !canUseFeature(tier, definition.feature);

  if (denied || unavailable) {
    getLoggerFactory(
      "TemplateResources",
      user.organizationId,
    )("authorize").warn(
      {
        provider: definition.provider,
        asset: definition.asset,
        reason: "access_denied",
      },
      "Template resource rejected",
    );

    throw new TemplateResourceAccessError(unavailable ? 402 : 403);
  }

  return provider.resolve(context, id);
}

/** Resolve only referenced roots; selected resources are never trusted as argument values. */
export async function resolveTemplateResources(
  context: TemplateResourceContext,
  content: unknown,
  bindings: TemplateResourceReference[],
  providers: TemplateResourceProvider[] = coreTemplateResourceProviders,
) {
  const logger = getLoggerFactory(
    "TemplateResources",
    context.user.organizationId,
  )("resolve");

  logger.debug(
    { stage: "discover", bindingCount: bindings.length },
    "Resolving template resources",
  );

  const selected = new Map<string, TemplateResourceReference>();
  const providerKeys = new Set<string>();
  for (const provider of providers) {
    const { definition } = provider;
    const key = `${definition.provider}\u0000${definition.asset}`;
    if (
      providerKeys.has(key) ||
      !definition.roots.length ||
      new Set(definition.roots).size !== definition.roots.length ||
      (definition.guardRoot &&
        !definition.roots.includes(definition.guardRoot)) ||
      (definition.linkRoot &&
        !definition.roots.includes(definition.linkRoot)) ||
      definition.roots.some(
        (root) =>
          !/^[A-Za-z_][A-Za-z0-9_]*$/.test(root) ||
          ["__proto__", "constructor", "prototype"].includes(root),
      )
    ) {
      logger.warn(
        {
          provider: definition.provider,
          asset: definition.asset,
          reason: "invalid_definition",
        },
        "Template resource rejected",
      );

      throw new Error("Invalid template resource definition");
    }

    providerKeys.add(key);
  }

  for (const binding of bindings) {
    const key = `${binding.provider}\u0000${binding.asset}`;
    if (
      selected.has(key) ||
      !providers.some(
        (item) =>
          item.definition.provider === binding.provider &&
          item.definition.asset === binding.asset,
      )
    ) {
      logger.warn(
        {
          provider: binding.provider,
          asset: binding.asset,
          reason: "unknown_or_duplicate_binding",
        },
        "Template resource rejected",
      );

      throw new Error("Unknown or duplicate template resource");
    }

    selected.set(key, binding);
  }

  const arguments_: Record<string, unknown> = {};
  if (
    hasUnavailableRequiredTemplateResource(
      content,
      providers.map((provider) => provider.definition),
    )
  ) {
    throw new Error("A required template resource is unavailable");
  }

  for (const provider of providers) {
    const definition = provider.definition;
    if (!usesTemplateResource(content, definition)) continue;

    const binding = selected.get(
      `${definition.provider}\u0000${definition.asset}`,
    );

    if (!binding) {
      const missingRoot = definition.roots.some(
        (root) =>
          requiresTemplateVariable(
            content,
            root,
            definition.guardRoot ?? root,
          ) &&
          !providers.some(
            (other) =>
              other.definition.roots.includes(root) &&
              selected.has(
                `${other.definition.provider}\u0000${other.definition.asset}`,
              ),
          ),
      );

      if (!missingRoot) {
        continue;
      }

      logger.warn(
        {
          provider: definition.provider,
          asset: definition.asset,
          reason: "selection_missing",
        },
        "Template resource rejected",
      );

      throw new Error(
        "Select a required template resource before sending this email",
      );
    }

    logger.debug(
      {
        provider: definition.provider,
        asset: definition.asset,
        stage: "resolve_provider",
      },
      "Resolving selected template resource",
    );

    let current: TemplateResourceResolution;
    try {
      current = await resolveTemplateResourceProvider(
        provider,
        context,
        binding.resourceId,
      );
    } catch (err) {
      logger.warn(
        {
          err,
          provider: definition.provider,
          asset: definition.asset,
          reason: "provider_resolution_failed",
        },
        "Template resource resolution failed",
      );

      throw err;
    }

    if (binding.revision !== current.version) {
      logger.warn(
        {
          provider: definition.provider,
          asset: definition.asset,
          reason: "revision_changed",
        },
        "Template resource rejected",
      );

      throw new Error("The selected resource changed; review it again");
    }

    if (definition.linkRoot) {
      const value = current.arguments[definition.linkRoot];
      try {
        if (
          typeof value !== "string" ||
          !["http:", "https:"].includes(new URL(value).protocol)
        ) {
          throw new Error("Invalid URL");
        }
      } catch {
        logger.warn(
          {
            provider: definition.provider,
            asset: definition.asset,
            reason: "invalid_link",
          },
          "Template resource rejected",
        );

        throw new Error("The selected resource link is unavailable");
      }
    }

    for (const [root, value] of Object.entries(current.arguments)) {
      if (!definition.roots.includes(root) || Object.hasOwn(arguments_, root)) {
        logger.warn(
          {
            provider: definition.provider,
            asset: definition.asset,
            root,
            reason: "argument_collision",
          },
          "Template resource rejected",
        );

        throw new Error("Template resource arguments conflict");
      }

      arguments_[root] = value;
    }

    if (
      definition.roots.some(
        (root) =>
          requiresTemplateVariable(
            content,
            root,
            definition.guardRoot ?? root,
          ) && current.arguments[root] == null,
      )
    ) {
      logger.warn(
        {
          provider: definition.provider,
          asset: definition.asset,
          reason: "argument_unavailable",
        },
        "Template resource rejected",
      );

      throw new Error("A required template resource argument is unavailable");
    }
  }

  logger.debug(
    { stage: "complete", count: Object.keys(arguments_).length },
    "Template resources resolved",
  );

  return arguments_;
}
