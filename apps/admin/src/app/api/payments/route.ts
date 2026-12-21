import { getServicesContainer, getUser } from "@/app/utils";
import { requireCanReadAppointment } from "@/lib/auth/require-appointment-read";
import { requirePermission } from "@/lib/auth/require-permission";
import { paymentsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/payments";
import { getLoggerFactory } from "@hacado/logger";
import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Payments
 * summary: List payments
 * description: Requires billing read permission, or a customer or appointment filter the caller is permitted to read.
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
 *   - name: type
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: method
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: status
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: customerId
 *     in: query
 *     description: Comma-separated IDs; only the first is used.
 *     schema:
 *       type: string
 *   - name: appointmentId
 *     in: query
 *     description: Comma-separated IDs; only the first is used.
 *     schema:
 *       type: string
 *   - name: start
 *     in: query
 *     description: Start date.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     description: End date.
 *     schema:
 *       type: string
 *       format: date-time
 * responses:
 *   "200":
 *     description: A page of payments.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required: [items, total]
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/PaymentResponse"
 *             total: { type: integer }
 * x-hacado-components:
 *   PaymentResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: PaymentSummary
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/payments")("GET");
  const servicesContainer = await getServicesContainer();

  const params = paymentsSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const limit = params.limit;
  const sort = params.sort;
  const offset = (page - 1) * limit;

  const start = params.start ?? undefined;
  const end = params.end ?? undefined;
  const range =
    start || end
      ? {
          start,
          end,
        }
      : undefined;

  const customerId = params.customerId?.[0] ?? undefined;
  const appointmentId = params.appointmentId?.[0] ?? undefined;
  const user = await getUser();
  if (!hasPermission(user, "billing", "read")) {
    if (appointmentId) {
      const permission = await requireCanReadAppointment(appointmentId, logger);
      if (!permission.ok) return permission.response;
    } else if (customerId) {
      const permission = await requirePermission("customer", "read", logger);
      if (!permission.ok) return permission.response;
    } else {
      const permission = await requirePermission("billing", "read", logger);
      if (!permission.ok) return permission.response;
    }
  }

  const search = params.search ?? undefined;
  const type = params.type ?? undefined;
  const method = params.method ?? undefined;
  const status = params.status ?? undefined;

  logger.debug(
    {
      limit,
      offset,
      range,
      customerId,
      appointmentId,
      search,
      type,
      method,
      status,
      sort,
    },
    "Listing payments",
  );

  const result = await servicesContainer.paymentsService.list({
    limit,
    offset,
    range,
    customerId,
    appointmentId,
    search,
    type,
    method,
    status,
    sort,
  });

  return NextResponse.json(result);
}
