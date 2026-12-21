import { getActor } from "@/app/utils";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { getSubscriptionBlockingResponseForAppointmentWriteActions } from "@/utils/subscription/subscription-access";
import { getLoggerFactory } from "@hacado/logger";
import { appointmentStatuses } from "@hacado/types/booking";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

const schema = z.object({
  status: z.enum(appointmentStatuses).exclude(["pending"]),
  doNotNotifyCustomer: z.boolean().optional(),
});

/**
 * @openapi
 * operationId: updateAppointmentStatus
 * tags:
 *   - Appointments
 * summary: Change an appointment status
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
 *                 export: appointmentStatuses
 *                 exclude:
 *                   - pending
 *           doNotNotifyCustomer:
 *             type: boolean
 * responses:
 *   "200":
 *     description: Success; the JSON response is the string "ok".
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request
 *   "401":
 *     description: Missing, invalid, expired, or revoked credentials
 *   "402":
 *     description: The subscription prevents this action
 *   "403":
 *     description: The user does not have access
 *   "404":
 *     description: Resource not found
 *   "500":
 *     description: Request failed
 * x-hacado-path-parameters:
 *   - name: id
 *     in: path
 *     required: true
 *     schema:
 *       type: string
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<"/api/appointments/[id]/status">,
) {
  const logger = getLoggerFactory("AdminAPI/appointments/[id]/status")("PATCH");
  const { id } = await params;
  const auth = await requireCanUpdateAppointment(id, logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = auth.servicesContainer;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      id,
    },
    "Processing appointment status update API request",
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

  const eventSource = await getActor();

  await servicesContainer.bookingService.changeAppointmentStatus(
    id,
    data.status,
    eventSource,
    data.doNotNotifyCustomer,
  );

  logger.debug(
    {
      appointmentId: id,
      newStatus: data.status,
      doNotNotifyCustomer: data.doNotNotifyCustomer ?? false,
    },
    "Appointment status changed successfully",
  );

  return NextResponse.json(okStatus);
}
