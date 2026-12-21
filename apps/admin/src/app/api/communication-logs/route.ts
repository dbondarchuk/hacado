import { getServicesContainer, getUser } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { communicationLogsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/communication-logs";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { gateMemberIds } from "@hacado/utils/gate-member-ids";
import { canFilterCommunicationByMember } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Communication Logs
 * summary: List communication logs
 * description: The member filter is restricted according to the current user's permissions.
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
 *   - name: id
 *     in: query
 *     description: Log ID.
 *     schema:
 *       type: string
 *   - name: appointmentId
 *     in: query
 *     description: Appointment ID.
 *     schema:
 *       type: string
 *   - name: direction
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: participantType
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: channel
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: status
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: customer
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: member
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: start
 *     in: query
 *     description: Start of date range.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     description: End of date range.
 *     schema:
 *       type: string
 *       format: date-time
 * responses:
 *   "200":
 *     description: A page of communication logs.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/CommunicationLogResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   CommunicationLogResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/communication"
 *       export: CommunicationLog
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/communication-logs")("GET");
  const permission = await requirePermission("communication", "read", logger);
  if (!permission.ok) return permission.response;

  const [servicesContainer, user] = await Promise.all([
    getServicesContainer(),
    getUser(),
  ]);

  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing communication logs API request",
  );

  const params = communicationLogsSearchParamsLoader(
    request.nextUrl.searchParams,
  );

  const page = params.page;
  const search = params.search ?? undefined;
  const limit = params.limit;
  const sort = params.sort;
  const id = params.id ?? undefined;
  const customerId = params.customer ?? undefined;
  const appointmentId = params.appointmentId ?? undefined;
  const direction = params.direction;
  const channel = params.channel;
  const status = params.status;
  const start = params.start ?? undefined;
  const end = params.end ?? undefined;
  const participantType = params.participantType ?? undefined;
  const memberIds = gateMemberIds(user, params.member ?? undefined, {
    canFilter: canFilterCommunicationByMember,
  });

  if (!canFilterCommunicationByMember(user) && !user.memberId) {
    return NextResponse.json(
      { success: false, code: "forbidden", error: "Forbidden" },
      { status: 403 },
    );
  }

  const offset = (page - 1) * limit;

  logger.debug(
    {
      page,
      limit,
      offset,
      id,
      memberIds,
    },
    "Fetching communication logs with parameters",
  );

  const res =
    await servicesContainer.communicationLogsService.getCommunicationLogs({
      id,
      offset,
      limit,
      search,
      sort,
      customerId,
      appointmentId,
      direction,
      channel,
      status,
      participantType,
      memberId: memberIds ?? undefined,
      range:
        start || end
          ? {
              start,
              end,
            }
          : undefined,
    });

  logger.debug(
    {
      total: res.total,
      count: res.items.length,
    },
    "Successfully retrieved communication logs",
  );

  return NextResponse.json(res);
}

/**
 * @openapi
 * tags:
 *   - Communication Logs
 * summary: Delete all communication logs
 * responses:
 *   "200":
 *     description: Logs deleted.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 */
export async function DELETE(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/communication-logs")("DELETE");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing deleting all communication logs API request",
  );

  await servicesContainer.communicationLogsService.clearAllLogs();

  logger.debug("All communication logs deleted successfully");

  return NextResponse.json(okStatus, { status: 200 });
}
