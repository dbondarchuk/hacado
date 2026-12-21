import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { setGiftCardStatusSchema } from "@hacado/api-sdk/admin/schemas/gift-cards";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Gift Cards
 * summary: Set a gift card status
 * description: Requires the giftCards subscription feature and giftCard update permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/GiftCardStatusInput"
 * responses:
 *   "200":
 *     description: Updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request or operation.
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 *   "404":
 *     description: Not found.
 * x-hacado-components:
 *   GiftCardStatusInput:
 *     x-zod-schema:
 *       module: "@hacado/api-sdk/admin/schemas/gift-cards"
 *       export: setGiftCardStatusSchema
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/gift-cards/[id]/status">,
) {
  const logger = getLoggerFactory("AdminAPI/gift-cards/[id]/status")("PUT");
  const featureAccess = await requireSubscriptionFeature("giftCards", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("giftCard", "update", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      giftCardId: id,
    },
    "Processing set gift card status API request",
  );

  const body = await request.json();
  const actor = await getActor();
  const { data, success, error } = setGiftCardStatusSchema.safeParse(body);

  if (!success) {
    logger.warn({ error }, "Invalid set gift card status request format");
    return NextResponse.json(
      {
        success: false,
        error: "Invalid request format",
        code: "invalid_request_format",
      },
      { status: 400 },
    );
  }

  const result = await servicesContainer.giftCardsService.setGiftCardStatus(
    id,
    data.status,
    actor,
  );

  if (!result) {
    logger.warn({ giftCardId: id }, "Gift card not found");
    return NextResponse.json(
      {
        success: false,
        error: "Gift card not found",
        code: "gift_card_not_found",
      },
      { status: 404 },
    );
  }

  logger.debug(
    { giftCardId: id, status: data.status },
    "Gift card status updated successfully",
  );

  return NextResponse.json(okStatus, { status: 200 });
}
