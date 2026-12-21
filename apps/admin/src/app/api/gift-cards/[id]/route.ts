import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { getLoggerFactory } from "@hacado/logger";
import { giftCardSchema } from "@hacado/types/booking";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Gift Cards
 * summary: Get a gift card
 * description: Requires the giftCards subscription feature and giftCard read permission.
 * responses:
 *   "200":
 *     description: The gift card.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/GiftCardResponse"
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 *   "404":
 *     description: Not found.
 * x-hacado-components:
 *   GiftCardInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: giftCardSchema
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/gift-cards/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/gift-cards/[id]")("GET");
  const featureAccess = await requireSubscriptionFeature("giftCards", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("giftCard", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      giftCardId: id,
    },
    "Processing get gift card by ID API request",
  );

  const giftCard = await servicesContainer.giftCardsService.getGiftCard(id);

  if (!giftCard) {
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
    { giftCardId: id, giftCardCode: giftCard.code },
    "Gift card found",
  );

  return NextResponse.json(giftCard);
}

/**
 * @openapi
 * tags:
 *   - Gift Cards
 * summary: Update a gift card
 * description: Requires the giftCards subscription feature and giftCard update permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/GiftCardInput"
 * responses:
 *   "200":
 *     description: Updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/gift-cards/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/gift-cards/[id]")("PUT");
  const featureAccess = await requireSubscriptionFeature("giftCards", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("giftCard", "update", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const actor = await getActor();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      giftCardId: id,
    },
    "Processing update gift card by ID API request",
  );

  const body = await request.json();
  const { data, success, error } = giftCardSchema.safeParse(body);

  if (!success) {
    logger.warn({ error }, "Invalid gift card update model format");
    return NextResponse.json(
      {
        success: false,
        error: "Invalid gift card update model format",
        code: "invalid_request_format",
      },
      { status: 400 },
    );
  }

  await servicesContainer.giftCardsService.updateGiftCard(id, data, actor);

  logger.debug(
    { giftCardId: id, giftCardCode: data.code },
    "Gift card updated successfully",
  );

  return NextResponse.json(okStatus, { status: 200 });
}

/**
 * @openapi
 * tags:
 *   - Gift Cards
 * summary: Delete a gift card
 * description: Requires the giftCards subscription feature and giftCard delete permission.
 * responses:
 *   "200":
 *     description: Deleted.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/GiftCardResponse"
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 *   "404":
 *     description: Not found.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/gift-cards/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/gift-cards/[id]")("DELETE");
  const featureAccess = await requireSubscriptionFeature("giftCards", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("giftCard", "delete", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      giftCardId: id,
    },
    "Processing delete gift card by ID API request",
  );

  const result = await servicesContainer.giftCardsService.deleteGiftCard(
    id,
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

  logger.debug({ giftCardId: id }, "Gift card deleted successfully");
  return NextResponse.json(result, { status: 200 });
}
