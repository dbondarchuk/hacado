"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import type { Appointment } from "@hacado/types/booking";
import {
  isAppointmentCoveredByPackage,
  isClosedAppointmentStatus,
} from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import { MemberName } from "@hacado/ui-admin/data-table";
import { Avatar, AvatarFallback, AvatarImage } from "@hacado/ui/avatar";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { useCurrencyFormat } from "@hacado/ui/context";
import { use12HourFormat } from "@hacado/ui/hooks";
import { Link } from "@hacado/ui/link";
import { canUpdateAppointment } from "@hacado/utils/permissions";
import { durationToTime } from "@hacado/utils/time";
import { CalendarCheck2, CalendarX2 } from "lucide-react";
import { DateTime } from "luxon";
import React from "react";
import { AppointmentActionButton } from "./action-button";
import { AppointmentDeclineDialog } from "./appointment-decline-dialog";
import { APPOINTMENT_STATUS_STYLES } from "./const";

export type AppointmentPendingRowProps = {
  appointment: Appointment;
  timeZone?: string;
  className?: string;
};

export const AppointmentPendingRow: React.FC<AppointmentPendingRowProps> = ({
  appointment,
  timeZone = "local",
  className,
}) => {
  const t = useI18n("admin");
  const locale = useLocale();
  const uses12HourFormat = use12HourFormat();
  const currencyFormat = useCurrencyFormat();
  const { user } = useAuth();
  const canUpdate = canUpdateAppointment(user, appointment.memberId);
  const customerName =
    appointment.customer?.name ?? appointment.fields.name ?? "";

  const initials = customerName
    .split(" ")
    .map((part) => part[0]?.toUpperCase())
    .filter(Boolean)
    .slice(0, 2)
    .join("");

  const start = DateTime.fromJSDate(appointment.dateTime, { zone: timeZone });
  const end = start.plus({ minutes: appointment.totalDuration });
  const timeFormat = uses12HourFormat ? "h:mm" : "HH:mm";

  return (
    <div className={cn("flex flex-col gap-4 px-5 py-5", className)}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-10 shrink-0">
            <AvatarImage
              src={appointment.customer?.avatar ?? undefined}
              alt={customerName}
            />
            <AvatarFallback className="bg-primary/10 font-display text-primary">
              {initials || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">
              <Link
                href={`/dashboard/customers/${appointment.customerId}`}
                variant="underline"
              >
                {customerName}
              </Link>
            </p>
            <p className="truncate text-sm text-muted-foreground">
              <Link
                href={`/dashboard/appointments/${appointment._id}`}
                variant="underline"
              >
                {appointment.service.name}
              </Link>
            </p>
            {isAppointmentCoveredByPackage(appointment) ? (
              <p className="truncate text-xs text-muted-foreground">
                {t("catalog.packages.appointment.used", {
                  name: appointment.packageUsage!.name,
                })}
              </p>
            ) : null}
          </div>
        </div>
        <span
          className={`ml-1 shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${APPOINTMENT_STATUS_STYLES[appointment.status] ?? "bg-muted text-muted-foreground"}`}
        >
          {t(`appointments.status.${appointment.status}`)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
            {t("appointments.card.date")}
          </p>
          <p className="text-sm font-medium text-foreground">
            {start.toFormat("EEE, MMM d", { locale })}
          </p>
          <p className="text-xs text-muted-foreground">
            {start.toFormat("yyyy", { locale })}
          </p>
        </div>
        <div>
          <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
            {t("appointments.card.time")}
          </p>
          <p className="text-sm font-medium text-foreground">
            {start.toFormat(timeFormat, { locale })}–
            {end.toLocaleString(DateTime.TIME_SIMPLE, { locale })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t(
              "common.timeDuration",
              durationToTime(appointment.totalDuration),
            )}
          </p>
        </div>
      </div>

      {appointment.member ? (
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
            {t("appointments.card.member")}
          </p>
          <MemberName member={appointment.member} />
        </div>
      ) : null}

      {appointment.addons && appointment.addons.length > 0 ? (
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
            {t("appointments.card.addons")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {appointment.addons.map((addon) => (
              <span
                key={addon._id}
                className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs text-blue-600"
              >
                {addon.name}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {appointment.note ? (
        <div>
          <p className="mb-1.5 text-xs uppercase tracking-wide text-muted-foreground">
            {t("appointments.card.note")}
          </p>
          <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
            {appointment.note}
          </p>
        </div>
      ) : null}

      {!!appointment.totalPrice &&
      !isAppointmentCoveredByPackage(appointment) ? (
        <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3">
          <p className="text-sm text-muted-foreground">
            {t("appointments.card.price")}
          </p>
          <p className="font-display text-xl font-medium tracking-tight text-foreground">
            {currencyFormat(appointment.totalPrice)}
          </p>
        </div>
      ) : null}

      {canUpdate && !isClosedAppointmentStatus(appointment.status) ? (
        <div className="flex flex-wrap gap-2 justify-end">
          <AppointmentDeclineDialog
            appointment={appointment}
            trigger={
              <Button
                variant="destructive"
                size="sm"
                className="rounded-full inline-flex flex-row gap-1.5 items-center max-sm:w-full"
              >
                <CalendarX2 className="size-4" />
                {t("appointments.card.decline")}
              </Button>
            }
          />
          {appointment.status === "pending" ? (
            <AppointmentActionButton
              variant="default"
              size="sm"
              className="rounded-full max-sm:w-full"
              _id={appointment._id}
              status="confirmed"
              icon={CalendarCheck2}
            >
              {t("appointments.card.confirm")}
            </AppointmentActionButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
