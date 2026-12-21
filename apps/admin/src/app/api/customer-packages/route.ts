import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { soldPackagesSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/sold-packages";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Customer Packages
 * summary: List customer packages
 * description: Requires the packages subscription feature and package read permission.
 * parameters:
 *   - name: page
 *     in: query
 *     description: One-based page number.
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     description: Page size.
 *     schema:
 *       type: integer
 *       default: 10
 *   - name: search
 *     in: query
 *     description: Search text.
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     description: JSON array of sort options.
 *     schema:
 *       type: string
 *   - name: status
 *     in: query
 *     description: Comma-separated package statuses.
 *     schema:
 *       type: string
 *   - name: customerId
 *     in: query
 *     description: Comma-separated customer IDs.
 *     schema:
 *       type: string
 *   - name: packageId
 *     in: query
 *     description: Comma-separated package IDs.
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: A page of customer packages.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/CustomerPackageResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: The packages subscription feature is required.
 *   "403":
 *     description: Insufficient permission.
 * x-hacado-components:
 *   CustomerRecordResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/customers"
 *       export: Customer
 *   CustomerPackageResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: CustomerPackageResponse
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/customer-packages")("GET");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("package", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const params = soldPackagesSearchParamsLoader(request.nextUrl.searchParams);
  const offset = (params.page - 1) * params.limit;

  logger.debug("Getting customer packages", { params });

  const res = await servicesContainer.packagesService.getCustomerPackages({
    customerId: params.customerId ?? undefined,
    packageId: params.packageId ?? undefined,
    status: params.status ?? undefined,
    offset,
    limit: params.limit,
    search: params.search ?? undefined,
    sort: params.sort,
  });

  logger.debug("Successfully retrieved customer packages", {
    itemsCount: res.items.length,
  });

  return NextResponse.json(res);
}
