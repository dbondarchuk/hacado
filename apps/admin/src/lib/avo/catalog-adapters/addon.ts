import {
  appointmentAddonSchema,
  appointmentOptionSchema,
} from "@hacado/types/booking";

import {
  mergePartialUpdate,
  omitCatalogRoutingKeys,
  parseCreate,
  resolveEntityId,
  stringIdList,
  stripPersistedMeta,
} from "./shared";
import type { CatalogApplyContext, CatalogEntityAdapter } from "./types";

async function ensureAddonLinkedToServices(
  ctx: CatalogApplyContext,
  addonId: string,
  serviceIds: string[],
): Promise<void> {
  for (const serviceId of serviceIds) {
    const service = await ctx.services.catalogService.getService(serviceId);

    if (!service) {
      throw new Error(`Service not found: ${serviceId}`);
    }

    const currentAddons = service.addons ?? [];

    if (currentAddons.some((entry) => entry.id === addonId)) {
      continue;
    }

    const parsed = appointmentOptionSchema.safeParse({
      ...stripPersistedMeta(service as unknown as Record<string, unknown>),
      addons: [...currentAddons, { id: addonId }],
    });

    if (!parsed.success) {
      throw new Error(
        `Invalid service data while linking addon to ${serviceId}`,
      );
    }

    await ctx.services.catalogService.updateService(
      serviceId,
      parsed.data,
      ctx.actor,
    );
  }
}

async function unlinkAddonFromServices(
  ctx: CatalogApplyContext,
  addonId: string,
  serviceIds: string[],
): Promise<void> {
  for (const serviceId of serviceIds) {
    const service = await ctx.services.catalogService.getService(serviceId);

    if (!service) {
      throw new Error(`Service not found: ${serviceId}`);
    }

    const currentAddons = service.addons ?? [];
    const nextAddons = currentAddons.filter((entry) => entry.id !== addonId);

    if (nextAddons.length === currentAddons.length) {
      continue;
    }

    const parsed = appointmentOptionSchema.safeParse({
      ...stripPersistedMeta(service as unknown as Record<string, unknown>),
      addons: nextAddons,
    });

    if (!parsed.success) {
      throw new Error(
        `Invalid service data while unlinking addon from ${serviceId}`,
      );
    }

    await ctx.services.catalogService.updateService(
      serviceId,
      parsed.data,
      ctx.actor,
    );
  }
}

function collectEnsureServiceIds(body: Record<string, unknown>): string[] {
  return [
    ...new Set([
      ...(stringIdList(body.serviceIds) ?? []),
      ...(stringIdList(body.addServiceIds) ?? []),
    ]),
  ];
}

export const addonCatalogAdapter: CatalogEntityAdapter = {
  entityType: "addon",
  async apply(ctx, action, payload) {
    const { services, actor } = ctx;
    const body = { ...payload };

    if (action === "create") {
      const data = parseCreate(
        body,
        appointmentAddonSchema,
        "Invalid addon data",
      );

      const created = await services.catalogService.createAddon(data, actor);
      const createdId = created._id;
      const linkTo = collectEnsureServiceIds(body);

      if (linkTo.length) {
        await ensureAddonLinkedToServices(ctx, createdId, linkTo);
      }

      return {
        id: createdId,
        editHref: `/dashboard/catalog/addons/${createdId}`,
      };
    }

    const id = resolveEntityId(body, ["id", "addonId"]);
    if (!id) throw new Error("Addon id is required");

    if (action === "update") {
      const existing = await services.catalogService.getAddon(id);

      if (!existing) {
        throw new Error("Addon not found");
      }

      const fieldUpdates = omitCatalogRoutingKeys(body);
      const hasFieldUpdates = Object.keys(fieldUpdates).length > 0;

      if (hasFieldUpdates) {
        const data = mergePartialUpdate(
          existing as unknown as Record<string, unknown>,
          fieldUpdates,
          appointmentAddonSchema,
          "Invalid addon data",
        );

        await services.catalogService.updateAddon(id, data, actor);
      }

      const ensureOn = collectEnsureServiceIds(body);
      const removeFrom = stringIdList(body.removeServiceIds) ?? [];

      if (ensureOn.length) {
        await ensureAddonLinkedToServices(ctx, id, ensureOn);
      }

      if (removeFrom.length) {
        await unlinkAddonFromServices(ctx, id, removeFrom);
      }

      if (!hasFieldUpdates && !ensureOn.length && !removeFrom.length) {
        throw new Error("No addon changes provided");
      }

      return { id, editHref: `/dashboard/catalog/addons/${id}` };
    }

    if (action === "delete") {
      await services.catalogService.deleteAddon(id, actor);

      return { editHref: "/dashboard/catalog/addons" };
    }

    throw new Error(`Unsupported addon action: ${action}`);
  },
};
