import { getServicesContainer, getUser } from "@/app/utils";
import { scheduleSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/schedule";
import { getLoggerFactory } from "@hacado/logger";
import { resolveCalendarMemberId } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Schedule
 * summary: Get a member schedule
 * description: Defaults to the current member when no accessible member is selected.
 * parameters:
 *   - name: start
 *     in: query
 *     required: true
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     required: true
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: member
 *     in: query
 *     schema:
 *       type: string
 *     description: Member filter; access is limited by the user's calendar permissions.
 * responses:
 *   "200":
 *     description: Schedule for the requested range.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           description: Schedule keyed by date (YYYY-MM-DD). Each value is the shifts for that day; an empty array means no shifts.
 *           additionalProperties:
 *             x-zod-schema:
 *               module: "@hacado/types/configuration/schedule"
 *               export: dayScheduleSchema
 *             x-zod-component: ScheduleDay
 *           example:
 *             2026-01-05:
 *               - start: 09:00
 *                 end: 17:00
 *             2026-01-06: []
 *         example:
 *           2026-01-05:
 *             - start: 09:00
 *               end: 17:00
 *           2026-01-06: []
 *   "400":
 *     description: Missing or invalid date range.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/schedule")("GET");
  const servicesContainer = await getServicesContainer();
  const user = await getUser();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing schedule API request",
  );

  const searchParams = scheduleSearchParamsLoader(request.nextUrl.searchParams);
  const { start, end, member } = searchParams;

  const memberId = resolveCalendarMemberId(user, member);

  if (!start || !end) {
    logger.warn({ start, end }, "Missing required date range parameters");
    return NextResponse.json(
      { error: "Start and end dates are required" },
      { status: 400 },
    );
  }

  const response = await servicesContainer.scheduleService.getSchedule(
    start,
    end,
    memberId ?? user.memberId,
  );

  logger.debug(
    {
      start,
      end,
      memberId: memberId ?? user.memberId,
    },
    "Successfully retrieved schedule",
  );

  return NextResponse.json(response);
}
