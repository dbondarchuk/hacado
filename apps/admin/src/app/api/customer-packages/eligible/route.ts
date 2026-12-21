import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Customer Packages
 * summary: Find eligible customer packages
 * description: Requires the packages subscription feature and package read permission. Returns an empty list if customerId, memberId, or serviceId (or optionId) is missing. dateTime defaults to now.
 * parameters:
 *   - name: customerId
 *     in: query
 *     description: Customer ID.
 *     schema:
 *       type: string
 *   - name: serviceId
 *     in: query
 *     description: Service ID.
 *     schema:
 *       type: string
 *   - name: optionId
 *     in: query
 *     description: Alternative to serviceId.
 *     schema:
 *       type: string
 *   - name: memberId
 *     in: query
 *     description: Member ID.
 *     schema:
 *       type: string
 *   - name: dateTime
 *     in: query
 *     description: Appointment date and time.
 *     schema:
 *       type: string
 *       format: date-time
 * responses:
 *   "200":
 *     description: Eligible packages.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - items
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/CustomerPackageResponse"
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: The packages subscription feature is required.
 *   "403":
 *     description: Insufficient permission.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/customer-packages/eligible")("GET");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const { ok, response } = await requirePermission("package", "read", logger);

  if (!ok) return response;

  logger.debug("Getting eligible packages", {
    request: request.nextUrl.searchParams,
  });

  const customerId = request.nextUrl.searchParams.get("customerId") ?? "";
  const serviceId =
    request.nextUrl.searchParams.get("serviceId") ||
    request.nextUrl.searchParams.get("optionId") ||
    "";

  const memberId = request.nextUrl.searchParams.get("memberId") ?? "";
  const dateTimeRaw = request.nextUrl.searchParams.get("dateTime");
  const appointmentDate = dateTimeRaw ? new Date(dateTimeRaw) : new Date();

  if (!customerId || !serviceId || !memberId) {
    logger.debug("Invalid request parameters", {
      customerId,
      serviceId,
      memberId,
    });

    return NextResponse.json({ items: [] });
  }

  const servicesContainer = await getServicesContainer();
  const option = await servicesContainer.catalogService.getService(serviceId);
  const optionStaffMemberIds = (option?.staff ?? []).map((s) => s.memberId);

  const items = await servicesContainer.packagesService.findEligible({
    customerId,
    serviceId,
    memberId,
    appointmentDate,
    optionStaffMemberIds,
  });

  logger.debug("Successfully retrieved eligible packages", {
    itemsCount: items.length,
  });

  return NextResponse.json({ items });
}
