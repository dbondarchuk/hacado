import { getServicesContainer, getUser } from "@/app/utils";
import { calendarSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/calendar";
import { getLoggerFactory } from "@hacado/logger";
import {
  AppointmentStatus,
  appointmentStatuses,
  CalendarEvent,
  isClosedAppointmentStatus,
} from "@hacado/types/booking";
import { resolveCalendarMemberId } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Calendar
 * summary: Get calendar and schedule
 * description: Titles for other members' external calendar events are returned as Busy.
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
 *   - name: includeClosed
 *     in: query
 *     schema:
 *       type: boolean
 *       default: false
 * responses:
 *   "200":
 *     description: Calendar events and schedule.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - events
 *             - schedule
 *           properties:
 *             events:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/CalendarEventResponse"
 *             schedule:
 *               type: object
 *               description: Schedule keyed by date (YYYY-MM-DD).
 *               additionalProperties:
 *                 x-zod-schema:
 *                   module: "@hacado/types/configuration/schedule"
 *                   export: dayScheduleSchema
 *                 x-zod-component: ScheduleDay
 *   "400":
 *     description: Missing or invalid date range.
 * x-hacado-components:
 *   CalendarEventResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: CalendarEvent
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/calendar")("GET");
  const servicesContainer = await getServicesContainer();
  const user = await getUser();

  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing calendar API request",
  );

  const searchParams = calendarSearchParamsLoader(request.nextUrl.searchParams);
  const { start, end, includeClosed, member } = searchParams;
  const memberId = resolveCalendarMemberId(user, member);
  if (!start || !end) {
    logger.warn("Missing required date range parameters");
    return NextResponse.json(
      { error: "Start and end dates are required" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      start,
      end,
      includeClosed,
      memberId,
    },
    "Fetching calendar data",
  );

  const statuses: AppointmentStatus[] = appointmentStatuses.filter(
    (s) => includeClosed || !isClosedAppointmentStatus(s),
  );

  const [fullEvents, schedule] = await Promise.all([
    servicesContainer.bookingService.getCalendarEvents(
      start,
      end,
      statuses,
      memberId,
    ),
    servicesContainer.scheduleService.getSchedule(
      start,
      end,
      memberId ?? user.memberId,
    ),
  ]);

  // Trim actual calendar events titles for other members
  const events: CalendarEvent[] = fullEvents.map((event) =>
    "_id" in event
      ? event
      : {
          ...event,
          title: event.memberId === user.memberId ? event.title : "Busy",
        },
  );

  logger.debug(
    {
      start,
      end,
      includeClosed,
      memberId,
      eventCount: events.length,
    },
    "Successfully retrieved calendar data",
  );

  return NextResponse.json({
    events,
    schedule,
  });
}
