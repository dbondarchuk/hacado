import { fieldSchema } from "@hacado/types/booking";

import {
  mergePartialUpdate,
  omitCatalogRoutingKeys,
  parseCreate,
  resolveEntityId,
} from "./shared";
import type { CatalogEntityAdapter } from "./types";

export const fieldCatalogAdapter: CatalogEntityAdapter = {
  entityType: "field",
  async apply(ctx, action, payload) {
    const { services, actor } = ctx;
    const body = { ...payload };

    if (action === "create") {
      const data = parseCreate(body, fieldSchema, "Invalid field data");
      const created = await services.catalogService.createField(data, actor);

      return {
        id: created._id,
        editHref: `/dashboard/catalog/fields/${created._id}`,
      };
    }

    const id = resolveEntityId(body, ["id", "fieldId"]);
    if (!id) throw new Error("Field id is required");

    if (action === "update") {
      const existing = await services.catalogService.getField(id);

      if (!existing) {
        throw new Error("Field not found");
      }

      const patch = omitCatalogRoutingKeys(body);

      if (!Object.keys(patch).length) {
        throw new Error("No field changes provided");
      }

      const data = mergePartialUpdate(
        existing as unknown as Record<string, unknown>,
        patch,
        fieldSchema,
        "Invalid field data",
      );

      await services.catalogService.updateField(id, data, actor);

      return { id, editHref: `/dashboard/catalog/fields/${id}` };
    }

    if (action === "delete") {
      await services.catalogService.deleteField(id, actor);

      return { editHref: "/dashboard/catalog/fields" };
    }

    throw new Error(`Unsupported field action: ${action}`);
  },
};
