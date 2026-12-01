"use client";

import { useI18n } from "@hacado/i18n/client";
import { TableToolbarActionLabel } from "@hacado/ui-admin/data-table";
import { Link } from "@hacado/ui/link";
import { CalendarClock } from "lucide-react";

export function ScheduleAppointmentButton({
  customerId,
  standalone = false,
}: {
  customerId?: string;
  /** Use outside the table toolbar (e.g. empty state). */
  standalone?: boolean;
}) {
  const t = useI18n("admin");
  const label = customerId
    ? t("customers.scheduleAppointment")
    : t("appointments.scheduleAppointment");

  const href = customerId
    ? `/dashboard/appointments/new?customer=${customerId}`
    : "/dashboard/appointments/new";

  return (
    <Link
      button
      href={href}
      size={standalone ? "md" : "sm"}
      variant="default"
      aria-label={label}
    >
      <CalendarClock className="h-4 w-4" />
      {standalone ? (
        label
      ) : (
        <TableToolbarActionLabel>{label}</TableToolbarActionLabel>
      )}
    </Link>
  );
}
