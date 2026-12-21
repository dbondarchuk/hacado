import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { getLoggerFactory } from "@hacado/logger";
import { appointmentPackageSchema, PackageError } from "@hacado/types/booking";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Packages
 * summary: Get a package
 * description: Requires the packages subscription feature and package read permission.
 * responses:
 *   "200":
 *     description: The package.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/PackageResponse"
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 *   "404":
 *     description: Not found.
 * x-hacado-components:
 *   PackageInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: appointmentPackageSchema
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/api/packages/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/packages/[id]")("GET");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("package", "read", logger);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const servicesContainer = await getServicesContainer();
  const pkg = await servicesContainer.packagesService.getPackage(id);
  if (!pkg) {
    return NextResponse.json(
      { success: false, code: "package_not_found" },
      { status: 404 },
    );
  }

  return NextResponse.json(pkg);
}

/**
 * @openapi
 * tags:
 *   - Packages
 * summary: Update a package
 * description: Requires the packages subscription feature and package update permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/PackageInput"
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
 *   "404":
 *     description: Not found.
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/packages/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/packages/[id]")("PUT");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("package", "update", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const { id } = await params;
  const servicesContainer = await getServicesContainer();
  const body = await request.json();
  const { data, success, error } = appointmentPackageSchema.safeParse(body);
  if (!success) {
    return NextResponse.json(
      { success: false, error, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    const result = await servicesContainer.packagesService.updatePackage(
      id,
      data,
      actor,
    );

    if (!result) {
      return NextResponse.json(
        { success: false, code: "package_not_found" },
        { status: 404 },
      );
    }

    return NextResponse.json(okStatus);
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

/**
 * @openapi
 * tags:
 *   - Packages
 * summary: Delete a package
 * description: Requires the packages subscription feature and package delete permission.
 * responses:
 *   "200":
 *     description: Deleted.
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
 *   "404":
 *     description: Not found.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: RouteContext<"/api/packages/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/packages/[id]")("DELETE");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("package", "delete", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const { id } = await params;
  const servicesContainer = await getServicesContainer();
  try {
    const result = await servicesContainer.packagesService.deletePackage(
      id,
      actor,
    );

    if (!result) {
      return NextResponse.json(
        { success: false, code: "package_not_found" },
        { status: 404 },
      );
    }

    return NextResponse.json(okStatus);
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
