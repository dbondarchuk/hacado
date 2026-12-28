import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { getLoggerFactory } from "@hacado/logger";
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
    const loggerFactory = getLoggerFactory(
      "AdminAPI/avo/catalog-adapters/discount",
    );

    const logger = loggerFactory("apply");
    logger.debug(
      { event: "function.enter", action },
      "Applying discount catalog action",
    );

    const { services, actor } = ctx;
    try {
      logger.debug(
        { action, stage: "check_subscription" },
        "Checking discount feature access",
      );

      const discountFeature = await requireSubscriptionFeature(
        "discounts",
        logger,
      );

      if (!discountFeature.ok) {
        logger.warn(
          { action, reason: "feature_unavailable" },
          "Discount catalog action rejected",
        );

        throw new Error("Discounts feature is not available on this plan");
      }

      logger.debug(
        { action, stage: "normalize_payload" },
        "Normalizing discount catalog fields",
      );

      const body = normalizeDiscountPayload({ ...payload });

      if (action === "create") {
        logger.debug(
          { action, stage: "validate_create" },
          "Validating discount catalog action",
        );

        const data = parseCreate(body, discountSchema, "Invalid discount data");
        logger.debug(
          { action, stage: "create_discount" },
          "Creating catalog discount",
        );

        const created = await services.catalogService.createDiscount(
          data,
          actor,
        );

        logger.debug(
          { event: "function.return", action, discountId: created._id },
          "Discount catalog action completed",
        );

        return {
          id: created._id,
          editHref: `/dashboard/catalog/discounts/${created._id}`,
        };
      }

      const id = resolveEntityId(body, ["id", "discountId"]);
      if (!id) {
        logger.warn(
          { action, reason: "id_missing" },
          "Discount catalog action rejected",
        );

        throw new Error("Discount id is required");
      }

      if (action === "update") {
        logger.debug(
          { action, discountId: id, stage: "load_discount" },
          "Loading catalog discount",
        );

        const existing = await services.catalogService.getDiscount(id);

        if (!existing) {
          logger.warn(
            { action, discountId: id, reason: "discount_not_found" },
            "Discount catalog action rejected",
          );

          throw new Error("Discount not found");
        }

        const patch = omitCatalogRoutingKeys(body);

        if (!Object.keys(patch).length) {
          logger.warn(
            { action, discountId: id, reason: "empty_update" },
            "Discount catalog action rejected",
          );

          throw new Error("No discount changes provided");
        }

        logger.debug(
          { action, discountId: id, stage: "validate_update" },
          "Validating catalog discount update",
        );

        const data = mergePartialUpdate(
          existing as unknown as Record<string, unknown>,
          patch,
          discountSchema,
          "Invalid discount data",
        );

        logger.debug(
          { action, discountId: id, stage: "update_discount" },
          "Updating catalog discount",
        );

        await services.catalogService.updateDiscount(id, data, actor);

        logger.debug(
          { event: "function.return", action, discountId: id },
          "Discount catalog action completed",
        );

        return { id, editHref: `/dashboard/catalog/discounts/${id}` };
      }

      if (action === "delete") {
        logger.debug(
          { action, discountId: id, stage: "delete_discount" },
          "Deleting catalog discount",
        );

        await services.catalogService.deleteDiscount(id, actor);

        logger.debug(
          { event: "function.return", action, discountId: id },
          "Discount catalog action completed",
        );

        return { editHref: "/dashboard/catalog/discounts" };
      }

      logger.warn(
        { action, reason: "unsupported_action" },
        "Discount catalog action rejected",
      );

      throw new Error(`Unsupported discount action: ${action}`);
    } catch (err) {
      logger.error(
        { event: "function.error", err, action },
        "Discount catalog action failed",
      );

      throw err;
    }
  },
};
