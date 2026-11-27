import { appointmentOptionSchema } from "@hacado/types/booking";

import {
  mergePartialUpdate,
  omitCatalogRoutingKeys,
  parseCreate,
  resolveEntityId,
} from "./shared";
import type { CatalogEntityAdapter } from "./types";

export const serviceCatalogAdapter: CatalogEntityAdapter = {
  entityType: "service",
  async apply(ctx, action, payload) {
    const { services, actor } = ctx;
    const body = { ...payload };

    if (action === "create") {
      const data = parseCreate(
        body,
        appointmentOptionSchema,
        "Invalid service data",
      );

      const created = await services.catalogService.createService(data, actor);

      return {
        id: created._id,
        editHref: `/dashboard/catalog/services/${created._id}`,
      };
    }

    const id = resolveEntityId(body, ["id", "serviceId"]);
    if (!id) throw new Error("Service id is required");

    if (action === "update") {
      const existing = await services.catalogService.getService(id);

      if (!existing) {
        throw new Error("Service not found");
      }

      const patch = omitCatalogRoutingKeys(body);

      if (!Object.keys(patch).length) {
        throw new Error("No service changes provided");
      }

      const data = mergePartialUpdate(
        existing as unknown as Record<string, unknown>,
        patch,
        appointmentOptionSchema,
        "Invalid service data",
      );

      await services.catalogService.updateService(id, data, actor);

      return { id, editHref: `/dashboard/catalog/services/${id}` };
    }

    if (action === "delete") {
      await services.catalogService.deleteService(id, actor);

      return { editHref: "/dashboard/catalog/services" };
    }

    throw new Error(`Unsupported service action: ${action}`);
  },
};
