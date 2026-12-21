import { getActor } from "@/app/utils";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { getSubscriptionBlockingResponseForAppointmentWriteActions } from "@/utils/subscription/subscription-access";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

const schema = z.object({
  dateTime: z.coerce.date<Date>(),
  duration: z.coerce.number<number>().int().min(1),
  doNotNotifyCustomer: z.coerce.boolean<boolean>().optional(),
});

/**
 * @openapi
 * tags:
 *   - Appointments
 * summary: Reschedule an appointment
 * description: Requires permission to update the appointment. Booking changes can be blocked if the subscription is inactive or past due.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - dateTime
 *           - duration
 *         properties:
 *           dateTime:
 *             type: string
 *             format: date-time
 *           duration:
 *             type: integer
 *             minimum: 1
 *           doNotNotifyCustomer:
 *             type: boolean
 * responses:
 *   "200":
 *     description: Rescheduled.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid reschedule request.
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription does not permit booking changes.
 *   "403":
 *     description: Permission to update the appointment is required.
 *   "404":
 *     description: Appointment not found.
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<"/api/appointments/[id]/reschedule">,
) {
  const logger = getLoggerFactory("AdminAPI/appointments/[id]/reschedule")(
    "PATCH",
  );

  const { id } = await params;
  const auth = await requireCanUpdateAppointment(id, logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = auth.servicesContainer;
  const eventSource = await getActor();

  logger.debug(
    {
      url: request.url,
      method: request.method,
      id,
    },
    "Processing appointment reschedule API request",
  );

  const blockedResponse =
    await getSubscriptionBlockingResponseForAppointmentWriteActions();

  if (blockedResponse) {
    return blockedResponse;
  }

  const body = await request.json();
  const { data, success, error } = schema.safeParse(body);

  if (!success) {
    logger.warn({ error }, "Invalid request format");
    return NextResponse.json(
      { success: false, error, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  await servicesContainer.bookingService.rescheduleAppointment(
    id,
    data.dateTime,
    data.duration,
    eventSource,
    data.doNotNotifyCustomer,
  );

  logger.debug(
    {
      appointmentId: id,
      dateTime: data.dateTime,
      duration: data.duration,
      doNotNotifyCustomer: data.doNotNotifyCustomer,
    },
    "Appointment rescheduled successfully",
  );

  return NextResponse.json(okStatus);
}
