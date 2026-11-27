import { getLoggerFactory } from "@hacado/logger";
import {
  appointmentPackageSchema,
  packageAdjustRequestSchema,
  type PackageAdjustRequest,
} from "@hacado/types/booking";

import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";

import {
  asString,
  mergePartialUpdate,
  omitCatalogRoutingKeys,
  parseCreate,
  resolveEntityId,
} from "./shared";
import type { CatalogEntityAdapter } from "./types";

const loggerFactory = getLoggerFactory("AdminAPI/avo/catalog-adapters/package");

export const packageCatalogAdapter: CatalogEntityAdapter = {
  entityType: "package",
  async apply(ctx, action, payload) {
    const { services, actor } = ctx;
    const body = { ...payload };
    const packagesFeature = await requireSubscriptionFeature(
      "packages",
      loggerFactory("apply"),
    );

    if (!packagesFeature.ok) {
      throw new Error("Packages feature is not available on this plan");
    }

    if (action === "create") {
      const data = parseCreate(
        body,
        appointmentPackageSchema,
        "Invalid package data",
      );

      const created = await services.packagesService.createPackage(data, actor);

      return {
        id: created._id,
        editHref: `/dashboard/catalog/packages/${created._id}`,
      };
    }

    const packageId = resolveEntityId(body, ["packageId", "id"]);

    if (action === "sell") {
      if (!packageId) throw new Error("packageId is required");

      const customerId = asString(body.customerId);
      if (!customerId) throw new Error("customerId is required");

      const result = await services.packagesService.issue({
        packageId,
        customerId,
        channel: "admin",
        source: actor,
        paymentId: asString(body.paymentId) || undefined,
        price: body.price !== undefined ? Number(body.price) : undefined,
      });

      return {
        id: result._id,
        editHref: `/dashboard/catalog/packages/sold?customerPackageId=${result._id}`,
      };
    }

    if (action === "adjust") {
      const customerPackageId = resolveEntityId(body, [
        "customerPackageId",
        "id",
      ]);

      if (!customerPackageId) {
        throw new Error("customerPackageId is required");
      }

      const parsed = packageAdjustRequestSchema.safeParse(body);
      if (!parsed.success) throw new Error("Invalid package adjust request");

      await services.packagesService.adjust(
        customerPackageId,
        parsed.data as PackageAdjustRequest,
        actor,
      );

      return {
        editHref: `/dashboard/catalog/packages/sold?id=${customerPackageId}`,
      };
    }

    if (action === "update") {
      if (!packageId) throw new Error("packageId is required");

      const existing = await services.packagesService.getPackage(packageId);

      if (!existing) {
        throw new Error("Package not found");
      }

      const patch = omitCatalogRoutingKeys(body);

      if (!Object.keys(patch).length) {
        throw new Error("No package changes provided");
      }

      const data = mergePartialUpdate(
        existing as unknown as Record<string, unknown>,
        patch,
        appointmentPackageSchema,
        "Invalid package data",
      );

      await services.packagesService.updatePackage(packageId, data, actor);

      return {
        id: packageId,
        editHref: `/dashboard/catalog/packages/${packageId}`,
      };
    }

    throw new Error(`Unsupported package action: ${action}`);
  },
};
