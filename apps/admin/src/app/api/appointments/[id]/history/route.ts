import { getServicesContainer } from "@/app/utils";
import { requireCanReadAppointment } from "@/lib/auth/require-appointment-read";
import { appointmentHistorySearchParamsLoader } from "@hacado/api-sdk/admin/search-params/appointment-history";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Appointments
 * summary: List appointment history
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
 *     description: JSON array of sort options; defaults to dateTime descending.
 * responses:
 *   "200":
 *     description: A page of appointment history.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 x-typescript-schema:
 *                   module: "@hacado/types/booking"
 *                   export: AppointmentHistoryEntry
 *                 x-typescript-component: AppointmentHistoryEntry
 *             total:
 *               type: integer
 *           additionalProperties: true
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/appointments/[id]/history">,
) {
  const logger = getLoggerFactory("AdminAPI/appointments/[id]/history")("GET");
  const servicesContainer = await getServicesContainer();
  const { id: appointmentId } = await params;
  const permission = await requireCanReadAppointment(appointmentId, logger);
  if (!permission.ok) return permission.response;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing appointment history API request",
  );

  const searchParams = appointmentHistorySearchParamsLoader(
    request.nextUrl.searchParams,
  );

  const page = searchParams.page;
  const search = searchParams.search ?? undefined;
  const limit = searchParams.limit;
  const sort = searchParams.sort ?? [
    {
      id: "dateTime",
      desc: true,
    },
  ];

  const offset = (page - 1) * limit;

  logger.debug(
    {
      page,
      limit,
      offset,
    },
    "Fetching appointment history with parameters",
  );

  const res = await servicesContainer.bookingService.getAppointmentHistory({
    offset,
    limit,
    search,
    sort: sort ?? undefined,
    appointmentId,
  });

  logger.debug(
    {
      total: res.total,
      count: res.items.length,
    },
    "Successfully retrieved appointment history",
  );

  return NextResponse.json(res);
}
