import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { checkDiscountNameAndCodeParamsLoader } from "@hacado/api-sdk/admin/search-params/discounts";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Discounts
 * summary: Check discount uniqueness
 * description: Requires the discounts subscription feature and discount read permission.
 * parameters:
 *   - name: name
 *     in: query
 *     schema:
 *       type: string
 *   - name: codes
 *     in: query
 *     schema:
 *       type: string
 *     description: Comma-separated discount codes.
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
 *           type: object
 *           required:
 *             - name
 *             - code
 *           properties:
 *             name:
 *               type: boolean
 *             code:
 *               type: object
 *               additionalProperties:
 *                 type: boolean
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/discounts/check")("GET");
  const featureAccess = await requireSubscriptionFeature("discounts", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("discount", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing check discount name and code uniqueness API request",
  );

  const params = checkDiscountNameAndCodeParamsLoader(
    request.nextUrl.searchParams,
  );

  // if (!params.name && !params.codes?.length) {
  //   logger.warn(
  //     { params },
  //     "Invalid check discount name and code uniqueness request format",
  //   );
  //   return NextResponse.json(
  //     {
  //       error: "Missing required parameters",
  //       success: false,
  //       code: "invalid_request_format",
  //     },
  //     { status: 400 },
  //   );
  // }

  const result =
    await servicesContainer.catalogService.checkDiscountUniqueNameAndCode(
      params.name ?? undefined,
      params.codes ?? undefined,
      params.id ?? undefined,
    );

  logger.debug(
    { params, result },
    "Discount name and code uniqueness check result",
  );

  return NextResponse.json(result, { status: 200 });
}
