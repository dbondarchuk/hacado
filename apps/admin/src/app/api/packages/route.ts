import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { packagesSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/packages";
import { getLoggerFactory } from "@hacado/logger";
import { appointmentPackageSchema, PackageError } from "@hacado/types/booking";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Packages
 * summary: List packages
 * description: Requires the packages subscription feature and package read permission.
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
 *         export: appointmentPackageStatuses
 *         format:
 *           prefix: "Comma-separated statuses: "
 *           suffix: .
 * responses:
 *   "200":
 *     description: A page of packages.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/PackageListResponse"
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
 *   PackageInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: appointmentPackageSchema
 *   PackageResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: AppointmentPackage
 *   PackageListResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: AppointmentPackageListModel
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/packages")("GET");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("package", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const params = packagesSearchParamsLoader(request.nextUrl.searchParams);
  const offset = (params.page - 1) * params.limit;

  const res = await servicesContainer.packagesService.getPackages({
    offset,
    limit: params.limit,
    search: params.search ?? undefined,
    sort: params.sort,
    status: params.status,
    priorityIds: params.priorityId ?? undefined,
  });

  return NextResponse.json(res);
}

/**
 * @openapi
 * tags:
 *   - Packages
 * summary: Create a package
 * description: Requires the packages subscription feature and package create permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/PackageInput"
 * responses:
 *   "201":
 *     description: Created package.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/PackageResponse"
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
  const logger = getLoggerFactory("AdminAPI/packages")("POST");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("package", "create", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const body = await request.json();
  const { data, error, success } = appointmentPackageSchema.safeParse(body);
  if (!success) {
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    const result = await servicesContainer.packagesService.createPackage(
      data,
      actor,
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof PackageError) {
      return NextResponse.json(
        { success: false, code: error.code, error: error.message },
        { status: 400 },
      );
    }

    throw error;
  }
}
