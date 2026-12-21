import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { getLoggerFactory } from "@hacado/logger";
import { appointmentPackageStatuses } from "@hacado/types/booking";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

const schema = z.object({
  status: z.enum(appointmentPackageStatuses),
});

/**
 * @openapi
 * tags:
 *   - Packages
 * summary: Set a package status
 * description: Requires the packages subscription feature and package update permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - status
 *         properties:
 *           status:
 *             type: string
 *             enum:
 *               x-hacado-import:
 *                 module: "@hacado/types/booking"
 *                 export: appointmentPackageStatuses
 * responses:
 *   "200":
 *     description: Updated package.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/PackageResponse"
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
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/packages/[id]/status">,
) {
  const logger = getLoggerFactory("AdminAPI/packages/[id]/status")("POST");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("package", "update", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const { id } = await params;
  const body = schema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json(
      { success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  const servicesContainer = await getServicesContainer();
  const result = await servicesContainer.packagesService.setPackageStatus(
    id,
    body.data.status,
    actor,
  );

  if (!result) {
    return NextResponse.json(
      { success: false, code: "package_not_found" },
      { status: 404 },
    );
  }

  return NextResponse.json(result);
}
