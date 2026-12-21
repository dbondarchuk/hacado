import { requireCanReadAppointment } from "@/lib/auth/require-appointment-read";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { requirePermission } from "@/lib/auth/require-permission";
import type { AppLogger } from "@hacado/logger";

export async function requireAssetAccess(
  asset: { customerId?: string; appointmentId?: string },
  action: "read" | "update",
  logger: AppLogger,
) {
  if (asset.customerId) {
    const permission = await requirePermission("customer", action, logger);
    if (!permission.ok) return permission;
  }

  if (asset.appointmentId) {
    const permission =
      action === "read"
        ? await requireCanReadAppointment(asset.appointmentId, logger)
        : await requireCanUpdateAppointment(asset.appointmentId, logger);

    if (!permission.ok) return permission;
  }

  if (!asset.customerId && !asset.appointmentId) {
    return requirePermission("page", action, logger);
  }

  return { ok: true as const, response: null };
}
