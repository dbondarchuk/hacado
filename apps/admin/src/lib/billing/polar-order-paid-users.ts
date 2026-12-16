import { invalidateOrganizationSessions } from "@/lib/auth/invalidate-organization-sessions";
import { getLoggerFactory } from "@hacado/logger";
import { getPolarClient } from "@hacado/services/billing";
import { ServicesContainer } from "@hacado/services/container";
import { systemEventSource } from "@hacado/types/events";
import type { models } from "@polar-sh/sdk/2026-10";
type Order = models.Order;

const USER_SLOTS_PRODUCT_TYPE = "users_amount";

function productIdFromOrder(order: Order): string | null {
  return (
    order.product_id?.trim() ||
    order.product?.id?.trim() ||
    order.subscription?.product_id?.trim() ||
    null
  );
}

function organizationIdFromOrder(order: Order): string | null {
  const metadata = order.metadata;
  const raw = metadata.org ?? metadata.referenceId;
  if (raw !== undefined && raw !== null) {
    const s = String(raw).trim();
    if (s) return s;
  }

  const ext = order.customer?.external_id;
  if (typeof ext === "string" && ext.trim()) return ext.trim();

  return null;
}

/**
 * Polar `order.paid` for recurring additional-user seat products
 * (`metadata.type === users_amount`).
 */
export async function applyPolarOrderPaidToUserSlots(
  order: Order,
): Promise<void> {
  const logger = getLoggerFactory("PolarOrderPaidUsers")(
    "applyPolarOrderPaidToUserSlots",
  );

  const organizationId = organizationIdFromOrder(order);
  if (!organizationId) {
    logger.debug("No organization id on order; skipping user slots update");
    return;
  }

  const org =
    await ServicesContainer(
      organizationId,
    ).organizationService.getOrganization();

  if (org?.feesExempt === true) {
    logger.debug({ organizationId }, "Fees exempt; skipping user slots update");
    return;
  }

  const productId = productIdFromOrder(order);
  if (!productId) {
    logger.debug({ orderId: order.id }, "No product id; skipping");
    return;
  }

  try {
    const polarClient = getPolarClient();
    const product = await polarClient.client.products.get(productId);
    if (String(product.metadata?.type ?? "") !== USER_SLOTS_PRODUCT_TYPE) {
      logger.debug({ productId }, "Not a users_amount product; skipping");
      return;
    }

    const usersAmount = Number(product.metadata?.users_amount ?? 0);
    if (!Number.isFinite(usersAmount) || usersAmount <= 0) {
      logger.warn({ productId, usersAmount }, "Invalid users_amount metadata");
      return;
    }

    const subscriptionId =
      order.subscription_id?.trim() ||
      order.subscription?.id?.trim() ||
      order.id;

    const billing = ServicesContainer(organizationId).billingService;
    await billing.upsertUserSlotGrant({
      polarSubscriptionId: subscriptionId,
      usersAmount,
      source: "addon",
    });

    const team = ServicesContainer(organizationId).teamService;
    await team.reconcileMembersToSlots(systemEventSource);
    await invalidateOrganizationSessions(organizationId);

    logger.info(
      { organizationId, usersAmount, subscriptionId },
      "Applied user slot purchase",
    );
  } catch (error) {
    logger.error(
      { error, organizationId, orderId: order.id },
      "applyPolarOrderPaidToUserSlots failed",
    );
  }
}
