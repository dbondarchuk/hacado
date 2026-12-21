import { getServicesContainer } from "@/app/utils";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { canReassignAppointment } from "@hacado/utils/permissions";
import {
  DEFAULT_SUGGESTED_SLOT_COUNT,
  SLOT_VARIETY_WINDOW_MS,
  availablePreferredSlots,
  selectSuggestedSlots,
} from "@hacado/utils/suggested-slots";
import { DateTime } from "luxon";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Appointments
 * summary: Suggest appointment times
 * description: Requires appointment create permission or permission to update the supplied appointment. Selecting another member requires reassignment permission.
 * parameters:
 *   - name: memberId
 *     in: query
 *     required: true
 *     schema:
 *       type: string
 *       minLength: 1
 *   - name: duration
 *     in: query
 *     required: true
 *     schema:
 *       type: integer
 *       minimum: 1
 *       maximum: 14400
 *     description: Appointment duration in minutes.
 *   - name: appointmentId
 *     in: query
 *     schema:
 *       type: string
 *     description: Existing appointment to exclude from availability.
 *   - name: preferred
 *     in: query
 *     style: form
 *     explode: true
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *         format: date-time
 *     description: Repeat for preferred times.
 * responses:
 *   "200":
 *     description: Suggested slots.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - slots
 *           properties:
 *             slots:
 *               type: array
 *               items:
 *                 type: string
 *                 format: date-time
 *   "400":
 *     description: Invalid suggestion parameters.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: The action or member reassignment is forbidden.
 *   "404":
 *     description: Appointment or member not found.
 *   "500":
 *     description: Unable to load suggestions.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/appointments/suggested-times")(
    "GET",
  );

  const params = request.nextUrl.searchParams;
  const memberId = params.get("memberId") ?? "";
  const appointmentId = params.get("appointmentId") || undefined;
  const duration = Number(params.get("duration"));
  const preferred = params
    .getAll("preferred")
    .slice(0, DEFAULT_SUGGESTED_SLOT_COUNT);

  logger.debug(
    { memberId, appointmentId, duration, preferredCount: preferred.length },
    "Loading appointment time suggestions",
  );

  if (
    !memberId ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 14400
  ) {
    logger.warn(
      { memberId, appointmentId, duration },
      "Invalid appointment suggestion parameters",
    );

    return NextResponse.json(
      { error: "Invalid suggestion parameters" },
      { status: 400 },
    );
  }

  try {
    const auth = appointmentId
      ? await requireCanUpdateAppointment(appointmentId, logger)
      : await requirePermission("appointment", "create", logger);

    if (!auth.ok) return auth.response;

    const originalMemberId =
      "appointment" in auth ? auth.appointment.memberId : auth.user.memberId;

    if (memberId !== originalMemberId && !canReassignAppointment(auth.user)) {
      logger.warn(
        { memberId, appointmentId },
        "Appointment suggestion member is forbidden",
      );

      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const services =
      "servicesContainer" in auth
        ? auth.servicesContainer
        : await getServicesContainer();

    const [general, member] = await Promise.all([
      services.configurationService.getConfiguration("general"),
      services.teamService.getMemberById(memberId),
    ]);

    if (!member) {
      logger.warn({ memberId }, "Appointment suggestion member not found");
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    logger.debug(
      { memberId, appointmentId, duration },
      "Fetching appointment availability",
    );

    const slots = await services.bookingService.getAvailability(
      duration,
      memberId,
      {
        excludeAppointmentId: appointmentId,
      },
    );

    if (!slots.length) {
      logger.debug(
        { memberId, appointmentId },
        "No appointment time suggestions available",
      );

      return NextResponse.json({ slots: [] });
    }

    const ordered = [
      ...new Map(
        slots.map((slot) => [Math.floor(slot.getTime() / 1000), slot]),
      ).values(),
    ]
      .filter((slot) => Number.isFinite(slot.getTime()))
      .sort((a, b) => a.getTime() - b.getTime());

    if (!ordered.length) {
      logger.warn(
        { memberId, appointmentId },
        "Appointment availability contained no valid slots",
      );

      return NextResponse.json({ slots: [] });
    }

    const matched = availablePreferredSlots(ordered, preferred);
    if (matched.length >= DEFAULT_SUGGESTED_SLOT_COUNT) {
      logger.debug(
        { memberId, appointmentId, suggestionCount: matched.length },
        "Preferred appointment times remain available",
      );

      return NextResponse.json({ slots: matched });
    }

    const preferredTimes = new Set(matched.map((slot) => slot.getTime()));
    const remaining = ordered.filter(
      (slot) => !preferredTimes.has(slot.getTime()),
    );

    if (!remaining.length) {
      logger.debug(
        { memberId, appointmentId, suggestionCount: matched.length },
        "No other appointment times available",
      );

      return NextResponse.json({ slots: matched });
    }

    logger.debug(
      { memberId, appointmentId, slotCount: ordered.length },
      "Loading nearby appointments for suggested times",
    );

    // Ranking only uses appointments near the first 48 hours of candidate slots;
    // later available slots remain eligible to fill the result.
    const { items } = await services.bookingService.getAppointments({
      memberId,
      status: ["pending", "confirmed"],
      limit: 500,
      sort: [{ id: "dateTime", desc: false }],
      endRange: {
        start: DateTime.fromJSDate(remaining[0]!, { zone: general.timeZone })
          .startOf("day")
          .toJSDate(),
      },
      range: {
        end: DateTime.fromMillis(
          remaining[0]!.getTime() + SLOT_VARIETY_WINDOW_MS,
          {
            zone: general.timeZone,
          },
        )
          .plus({ minutes: duration + 30 })
          .endOf("day")
          .toJSDate(),
      },
    });

    const suggestions = [
      ...matched,
      ...selectSuggestedSlots(
        remaining,
        general.timeZone,
        DEFAULT_SUGGESTED_SLOT_COUNT - matched.length,
        {
          duration,
          appointments: items.filter((item) => item._id !== appointmentId),
        },
      ),
    ];

    logger.debug(
      { memberId, appointmentId, suggestionCount: suggestions.length },
      "Appointment time suggestions ready",
    );

    return NextResponse.json({ slots: suggestions });
  } catch (error) {
    logger.error(
      { err: error, memberId, appointmentId },
      "Failed to load appointment time suggestions",
    );

    return NextResponse.json(
      { error: "Unable to load suggested times" },
      { status: 500 },
    );
  }
}
