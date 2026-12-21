import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { giftCardsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/gift-cards";
import { getLoggerFactory } from "@hacado/logger";
import { giftCardSchema } from "@hacado/types/booking";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Gift Cards
 * summary: List gift cards
 * description: Requires the giftCards subscription feature and giftCard read permission.
 * parameters:
 *   - name: page
 *     in: query
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     schema:
 *       type: integer
 *       default: 10
 *   - name: search
 *     in: query
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     schema:
 *       type: string
 *     description: JSON array of sort options.
 *   - name: priorityId
 *     in: query
 *     schema:
 *       type: string
 *     description: Comma-separated IDs to prioritize.
 *   - name: status
 *     in: query
 *     schema:
 *       type: string
 *     description:
 *       x-hacado-import:
 *         module: "@hacado/types/booking"
 *         export: giftCardStatus
 *         format:
 *           prefix: "Comma-separated statuses: "
 *           suffix: ; defaults to active.
 *   - name: expiresAtStart
 *     in: query
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: expiresAtEnd
 *     in: query
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: customerId
 *     in: query
 *     schema:
 *       type: string
 *     description: Comma-separated customer IDs.
 * responses:
 *   "200":
 *     description: A page of gift cards.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/GiftCardResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 * x-hacado-components:
 *   GiftCardInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: giftCardSchema
 *   GiftCardResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: GiftCardListModel
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/gift-cards")("GET");
  const featureAccess = await requireSubscriptionFeature("giftCards", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("giftCard", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing gift cards API request",
  );

  const params = giftCardsSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const search = params.search ?? undefined;
  const limit = params.limit;
  const sort = params.sort;

  const offset = (page - 1) * limit;
  const priorityIds = params.priorityId ?? undefined;
  const status = params.status ?? undefined;
  const expiresAtStart = params.expiresAtStart ?? undefined;
  const expiresAtEnd = params.expiresAtEnd ?? undefined;
  const customerId = params.customerId ?? undefined;

  const res = await servicesContainer.giftCardsService.getGiftCards({
    offset,
    limit,
    search,
    sort,
    priorityIds,
    status,
    expiresAt: {
      start: expiresAtStart,
      end: expiresAtEnd,
    },
    customerId,
  });

  logger.debug(
    {
      total: res.total,
      count: res.items.length,
    },
    "Successfully retrieved gift cards",
  );

  return NextResponse.json(res);
}

/**
 * @openapi
 * tags:
 *   - Gift Cards
 * summary: Create a gift card
 * description: Requires the giftCards subscription feature and giftCard create permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/GiftCardInput"
 * responses:
 *   "201":
 *     description: Created gift card.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/GiftCardResponse"
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/gift-cards")("POST");
  const featureAccess = await requireSubscriptionFeature("giftCards", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const { ok, response } = await requirePermission(
    "giftCard",
    "create",
    logger,
  );

  if (!ok) return response;

  const servicesContainer = await getServicesContainer();
  const actor = await getActor();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing create gift card API request",
  );

  const body = await request.json();

  const { data, error, success } = giftCardSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid gift card update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug({ giftCard: data }, "Creating gift card");
  const giftCard = await servicesContainer.giftCardsService.createGiftCard(
    data,
    actor,
  );

  logger.debug({ giftCardId: giftCard._id }, "Gift card created successfully");
  return NextResponse.json(giftCard, { status: 201 });
}
