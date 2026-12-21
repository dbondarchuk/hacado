import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import type { AppLogger } from "@hacado/logger";
import { canReadAppointment } from "@hacado/utils/permissions";
import { NextResponse } from "next/server";

export async function requireCanReadAppointment(id: string, logger: AppLogger) {
  const auth = await requirePermission("appointment", "read", logger);
  if (!auth.ok) return auth;

  const servicesContainer = await getServicesContainer();
  const appointment = await servicesContainer.bookingService.getAppointment(id);
  if (!appointment) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          success: false,
          code: "appointment_not_found",
          error: "Appointment not found",
        },
        { status: 404 },
      ),
    };
  }

  if (!canReadAppointment(auth.user, appointment.memberId)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, code: "forbidden", error: "Forbidden" },
        { status: 403 },
      ),
    };
  }

  return { ...auth, appointment, servicesContainer };
}
