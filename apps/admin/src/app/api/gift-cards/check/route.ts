import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { checkGiftCardCodeUniqueParamsLoader } from "@hacado/api-sdk/admin/search-params/gift-cards";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Gift Cards
 * summary: Check gift card uniqueness
 * description: Requires the giftCards subscription feature and giftCard read permission.
 * parameters:
 *   - name: code
 *     in: query
 *     schema:
 *       type: string
 *       minLength: 1
 *     required: true
 *   - name: id
 *     in: query
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: Uniqueness check result.
 *     content:
 *       application/json:
 *         schema:
 *           type: boolean
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/gift-cards/check")("GET");
  const featureAccess = await requireSubscriptionFeature("giftCards", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("giftCard", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing check gift card code uniqueness API request",
  );

  const params = checkGiftCardCodeUniqueParamsLoader(
    request.nextUrl.searchParams,
  );

  if (!params.code) {
    logger.warn({ params }, "Missing required code parameter");
    return NextResponse.json(
      {
        error: "Code is required",
        success: false,
        code: "missing_code_parameter",
      },
      { status: 400 },
    );
  }

  const result =
    await servicesContainer.giftCardsService.checkGiftCardCodeUnique(
      params.code,
      params.id ?? undefined,
    );

  logger.debug({ params, result }, "Gift card code uniqueness check result");
  return NextResponse.json(result, { status: 200 });
}
