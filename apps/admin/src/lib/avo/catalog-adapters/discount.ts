import { discountSchema } from "@hacado/types/booking";

import {
  asString,
  mergePartialUpdate,
  omitCatalogRoutingKeys,
  parseCreate,
  resolveEntityId,
  stringIdList,
} from "./shared";
import type { CatalogEntityAdapter } from "./types";

/**
 * Map AI-friendly discount fields onto discountSchema shape.
 * Schema wants: type, codes[], enabled, limitTo[{ options/addons/packages }].
 */
function normalizeDiscountPayload(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...payload };

  if (!next.type && typeof next.discountType === "string") {
    next.type = next.discountType;
  }

  delete next.discountType;

  if (!Array.isArray(next.codes)) {
    const single = asString(next.code);

    if (single) {
      next.codes = [single];
    }
  }

  delete next.code;

  if (next.enabled === undefined) {
    next.enabled = true;
  }

  const serviceIds =
    stringIdList(next.serviceIds) ?? stringIdList(next.optionIds);

  const addonIds = stringIdList(next.addonIds);
  const packageIds = stringIdList(next.packageIds);

  if (
    !next.limitTo &&
    (serviceIds?.length || addonIds?.length || packageIds?.length)
  ) {
    const entry: Record<string, unknown> = {};

    if (serviceIds?.length) {
      entry.options = serviceIds.map((id) => ({ id }));
    }

    if (addonIds?.length) {
      entry.addons = [{ ids: addonIds.map((id) => ({ id })) }];
    }

    if (packageIds?.length) {
      entry.packages = packageIds.map((id) => ({ id }));
    }

    next.limitTo = [entry];
  }

  delete next.serviceIds;
  delete next.optionIds;
  delete next.addonIds;
  delete next.packageIds;

  return next;
}

export const discountCatalogAdapter: CatalogEntityAdapter = {
  entityType: "discount",
  async apply(ctx, action, payload) {
    const { services, actor } = ctx;
    const body = normalizeDiscountPayload({ ...payload });

    if (action === "create") {
      const data = parseCreate(body, discountSchema, "Invalid discount data");
      const created = await services.catalogService.createDiscount(data, actor);

      return {
        id: created._id,
        editHref: `/dashboard/catalog/discounts/${created._id}`,
      };
    }

    const id = resolveEntityId(body, ["id", "discountId"]);
    if (!id) throw new Error("Discount id is required");

    if (action === "update") {
      const existing = await services.catalogService.getDiscount(id);

      if (!existing) {
        throw new Error("Discount not found");
      }

      const patch = omitCatalogRoutingKeys(body);

      if (!Object.keys(patch).length) {
        throw new Error("No discount changes provided");
      }

      const data = mergePartialUpdate(
        existing as unknown as Record<string, unknown>,
        patch,
        discountSchema,
        "Invalid discount data",
      );

      await services.catalogService.updateDiscount(id, data, actor);

      return { id, editHref: `/dashboard/catalog/discounts/${id}` };
    }

    if (action === "delete") {
      await services.catalogService.deleteDiscount(id, actor);

      return { editHref: "/dashboard/catalog/discounts" };
    }

    throw new Error(`Unsupported discount action: ${action}`);
  },
};
