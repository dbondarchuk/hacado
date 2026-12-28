import { getLoggerFactory } from "@hacado/logger";
import type { Discount } from "@hacado/types/booking";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import {
  discountTemplateArguments,
  discountVersion,
  isDiscountActive,
} from "@hacado/utils/discount-template";
import { hasPermission } from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import { getDbConnection } from "../database";

export async function hasDiscountUsageRemaining(
  organizationId: string,
  discount: Discount,
  customerId?: string,
) {
  const logger = getLoggerFactory(
    "DiscountTemplateResource",
    organizationId,
  )("usage");

  logger.debug(
    { discountId: discount._id, hasCustomer: !!customerId },
    "Checking discount usage",
  );

  if (!discount.maxUsage && !(discount.maxUsagePerCustomer && customerId)) {
    logger.debug({ reason: "no_applicable_limit" }, "Discount usage available");
    return true;
  }

  const appointments = (await getDbConnection()).collection("appointments");
  const scope = {
    organizationId,
    "discount.id": discount._id,
    status: { $in: ["confirmed", "pending"] },
  };

  if (
    discount.maxUsage &&
    (await appointments.countDocuments(scope)) >= discount.maxUsage
  ) {
    logger.debug(
      { discountId: discount._id, reason: "total_limit" },
      "Discount usage unavailable",
    );

    return false;
  }

  if (
    discount.maxUsagePerCustomer &&
    customerId &&
    (await appointments.countDocuments({ ...scope, customerId })) >=
      discount.maxUsagePerCustomer
  ) {
    logger.debug(
      { discountId: discount._id, reason: "customer_limit" },
      "Discount usage unavailable",
    );

    return false;
  }

  logger.debug(
    { discountId: discount._id, reason: "within_limits" },
    "Discount usage available",
  );

  return true;
}

export async function resolveDiscountTemplateResource(
  services: IServicesContainer,
  user: SessionUser,
  id: string,
  customerId?: string,
) {
  const logger = getLoggerFactory(
    "DiscountTemplateResource",
    user.organizationId,
  )("resolve");

  logger.debug(
    { discountId: id, hasCustomer: !!customerId },
    "Resolving discount resource",
  );

  if (
    !hasPermission(user, "discount", "read") ||
    !canUseFeature(user.subscriptionPlanTier, "discounts")
  ) {
    logger.debug(
      { discountId: id, reason: "access_denied" },
      "Discount resource unavailable",
    );

    throw new Error("Discount access is unavailable");
  }

  const discount = await services.catalogService.getDiscount(id);
  if (
    !discount ||
    !isDiscountActive(discount) ||
    !(await hasDiscountUsageRemaining(
      user.organizationId,
      discount,
      customerId,
    ))
  ) {
    logger.debug(
      { discountId: id, reason: "inactive_missing_or_exhausted" },
      "Discount resource unavailable",
    );

    throw new Error(
      "The discount is unavailable or expired; select another offer",
    );
  }

  const config = await services.configurationService.getConfigurations(
    "general",
    "brand",
  );

  logger.debug({ discountId: id }, "Discount resource resolved");
  return {
    id: discount._id,
    version: discountVersion(discount),
    arguments: discountTemplateArguments(
      discount,
      config.brand.language,
      config.general.currency,
      config.general.timeZone,
    ),
  };
}
