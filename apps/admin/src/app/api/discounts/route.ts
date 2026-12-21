import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { discountsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/discounts";
import { getLoggerFactory } from "@hacado/logger";
import { discountSchema } from "@hacado/types/booking";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Discounts
 * summary: List discounts
 * description: Requires the discounts subscription feature and discount read permission.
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
 *   - name: type
 *     in: query
 *     schema:
 *       type: string
 *     description:
 *       x-hacado-import:
 *         module: "@hacado/types/booking"
 *         export: discountTypes
 *         format:
 *           prefix: "Comma-separated discount types: "
 *           suffix: .
 *   - name: enabled
 *     in: query
 *     schema:
 *       type: string
 *     description: Comma-separated true/false values.
 *   - name: start
 *     in: query
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     schema:
 *       type: string
 *       format: date-time
 * responses:
 *   "200":
 *     description: A page of discounts.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/DiscountResponse"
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
 *   DiscountInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: discountSchema
 *   DiscountResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/services"
 *       export: CatalogDiscountResponse
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/discounts")("GET");
  const featureAccess = await requireSubscriptionFeature("discounts", logger);

  if (!featureAccess.ok) {
    return featureAccess.response;
  }

  const auth = await requirePermission("discount", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing discounts API request",
  );

  const params = discountsSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const search = params.search ?? undefined;
  const limit = params.limit;
  const sort = params.sort;

  const offset = (page - 1) * limit;
  const priorityIds = params.priorityId ?? undefined;
  const enabled = params.enabled ?? undefined;
  const start = params.start ?? undefined;
  const end = params.end ?? undefined;
  const type = params.type;

  const res = await servicesContainer.catalogService.getDiscounts({
    offset,
    limit,
    search,
    sort,
    priorityIds,
    enabled,
    range: {
      start,
      end,
    },
    type,
  });

  logger.debug(
    {
      total: res.total,
      count: res.items.length,
    },
    "Successfully retrieved discounts",
  );

  return NextResponse.json(res);
}

/**
 * @openapi
 * tags:
 *   - Discounts
 * summary: Create a discount
 * description: Requires the discounts subscription feature and discount create permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/DiscountInput"
 * responses:
 *   "201":
 *     description: Created discount.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/DiscountResponse"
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
  const logger = getLoggerFactory("AdminAPI/discounts")("POST");
  const featureAccess = await requireSubscriptionFeature("discounts", logger);
  if (!featureAccess.ok) {
    return featureAccess.response;
  }

  const auth = await requirePermission("discount", "create", logger);
  if (!auth.ok) {
    return auth.response;
  }

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing create discount API request",
  );

  const body = await request.json();

  const { data, error, success } = discountSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid discount update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug({ discount: data }, "Creating discount");
  const discount = await servicesContainer.catalogService.createDiscount(
    data,
    actor,
  );

  logger.debug({ discountId: discount._id }, "Discount created successfully");
  return NextResponse.json(discount, { status: 201 });
}
