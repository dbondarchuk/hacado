"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  Appointment,
  isAppointmentCoveredByPackage,
} from "@hacado/types/booking";
import { CustomerName } from "@hacado/ui-admin/data-table";
import { Avatar, AvatarFallback, AvatarImage } from "@hacado/ui/avatar";
import { Badge, BadgeProps } from "@hacado/ui/badge";
import { cn } from "@hacado/ui/cn";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { durationToTime } from "@hacado/utils/time";

import {
  CalendarCheck,
  CalendarClock,
  CalendarX,
  ChevronRight,
  UserX,
  Video,
} from "lucide-react";
import { DateTime } from "luxon";
import React from "react";

function StatusBadge({ appointment }: { appointment: Appointment }) {
  const t = useI18n("admin");
  let icon: React.ReactNode;
  let variant: BadgeProps["variant"];

  switch (appointment.status) {
    case "confirmed":
      icon = <CalendarCheck className="size-3.5" />;
      variant = "success";
      break;
    case "declined":
    case "canceled":
      icon = <CalendarX className="size-3.5" />;
      variant = "error";
      break;
    case "noShow":
      icon = <UserX className="size-3.5" />;
      variant = "error";
      break;
    case "pending":
    default:
      icon = <CalendarClock className="size-3.5" />;
      variant = "warning";
      break;
  }

  return (
    <Badge variant={variant} size="sm">
      {icon}
      <span>{t(`appointments.status.${appointment.status}`)}</span>
    </Badge>
  );
}

function memberInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0]?.toUpperCase())
    .filter(Boolean)
    .slice(0, 2)
    .join("");
}

function shortMemberName(appointment: Appointment) {
  const name = appointment.member?.name?.trim();
  if (!name) return appointment.member?.email ?? "-";

  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0];

  return `${parts[0]} ${parts[parts.length - 1]?.[0] ?? ""}.`;
}

function packageLabel(appointment: Appointment, restoredLabel: string) {
  const pkg = appointment.customerPackage;
  const usage = appointment.packageUsage;
  const name = pkg?.name ?? usage?.name;

  if (!name) return null;

  if (usage && !isAppointmentCoveredByPackage(appointment)) {
    return `${name} (${restoredLabel})`;
  }

  if (usage) {
    return `${name} (−${usage.credits})`;
  }

  if (pkg) {
    return `${name} · ${pkg.remainingCredits}/${pkg.totalCredits}`;
  }

  return name;
}

export function AppointmentMobileCard({
  data: appointment,
}: {
  data: Appointment;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();

  let dateTime = DateTime.fromJSDate(new Date(appointment.dateTime)).setZone(
    timeZone,
  );

  if (!dateTime.isValid) {
    dateTime = DateTime.invalid("invalid");
  }

  const dateLabel = dateTime.isValid
    ? dateTime.toLocaleString(DateTime.DATE_MED, { locale })
    : "-";

  const timeLabel = dateTime.isValid
    ? dateTime.toLocaleString(DateTime.TIME_SIMPLE, { locale })
    : "";

  const durationLabel = t(
    "common.timeDuration",
    durationToTime(appointment.totalDuration),
  );

  const showPrice =
    !!appointment.totalPrice && !isAppointmentCoveredByPackage(appointment);

  const memberName = shortMemberName(appointment);
  const memberDisplayName =
    appointment.member?.name || appointment.member?.email || "-";

  const packageText = packageLabel(
    appointment,
    t("appointments.table.columns.packageRestored"),
  );

  const meetingUrl = appointment.meetingInformation?.url;
  const notePreview = appointment.note
    ? appointment.note.length > 80
      ? `${appointment.note.substring(0, 80)}...`
      : appointment.note
    : null;

  return (
    <div className="relative rounded-xl border bg-background">
      <Link
        href={`/dashboard/appointments/${appointment._id}`}
        variant="none"
        className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
        aria-label={appointment.service.name}
      />
      <AppointmentMobileCardLayout
        className="relative z-10 pointer-events-none"
        dateTime={
          <>
            <span>{dateLabel}</span>
            {timeLabel ? (
              <>
                <span className="mx-1.5">·</span>
                <span className="font-semibold text-foreground">
                  {timeLabel}
                </span>
              </>
            ) : null}
          </>
        }
        status={<StatusBadge appointment={appointment} />}
        title={
          <Link
            href={`/dashboard/customers/${appointment.customerId}`}
            variant="underline"
            className="pointer-events-auto text-foreground"
            onClick={(event) => event.stopPropagation()}
          >
            <CustomerName customer={appointment.customer} />
          </Link>
        }
        subtitle={appointment.service.name}
        price={
          showPrice && typeof appointment.totalPrice === "number" ? (
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-base font-semibold tabular-nums">
                {currencyFormat(appointment.totalPrice)}
              </span>
              {appointment.discount ? (
                <span className="text-xs font-normal text-muted-foreground">
                  {appointment.discount.code}{" "}
                  {currencyFormat(-1 * appointment.discount.discountAmount)}
                </span>
              ) : null}
            </div>
          ) : appointment.discount ? (
            <span className="text-xs text-muted-foreground">
              {appointment.discount.code}{" "}
              {currencyFormat(-1 * appointment.discount.discountAmount)}
            </span>
          ) : null
        }
        note={
          notePreview ? (
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("appointments.table.columns.note")}
              </p>
              <p className="whitespace-pre-wrap text-sm text-foreground">
                {notePreview}
              </p>
            </div>
          ) : null
        }
        addons={
          appointment.addons?.length
            ? appointment.addons.map((addon) => (
                <Badge key={addon._id} variant="secondary" size="xs">
                  {addon.name}
                </Badge>
              ))
            : null
        }
        meta={
          <>
            <Avatar className="size-5 shrink-0">
              <AvatarImage
                src={appointment.member?.image ?? undefined}
                alt={memberDisplayName}
              />
              <AvatarFallback className="text-[10px]">
                {memberInitials(memberDisplayName)}
              </AvatarFallback>
            </Avatar>
            <span className="truncate">
              {memberName}
              <span className="mx-1">·</span>
              {durationLabel}
            </span>
          </>
        }
        tags={
          <>
            {packageText ? (
              <Badge
                variant="secondary"
                size="xs"
                className="max-w-36 truncate"
              >
                {packageText}
              </Badge>
            ) : null}
            {meetingUrl ? (
              <Link
                href={meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="none"
                size="sm"
                className="pointer-events-auto inline-flex items-center gap-1 text-sm font-medium text-primary"
                onClick={(event) => event.stopPropagation()}
              >
                <Video className="size-3.5" />
                {t("appointments.table.columns.meetingLink")}
              </Link>
            ) : null}
            <ChevronRight className="size-4 text-muted-foreground" />
          </>
        }
      />
    </div>
  );
}

export function AppointmentMobileCardLayout({
  dateTime,
  status,
  title,
  subtitle,
  price,
  note,
  addons,
  meta,
  tags,
  className,
}: {
  dateTime: React.ReactNode;
  status: React.ReactNode;
  title: React.ReactNode;
  subtitle: React.ReactNode;
  price?: React.ReactNode;
  note?: React.ReactNode;
  addons?: React.ReactNode;
  meta: React.ReactNode;
  tags?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-sm text-muted-foreground">{dateTime}</div>
        {status}
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold">{title}</div>
          <div className="mt-0.5 truncate text-sm text-muted-foreground">
            {subtitle}
          </div>
        </div>
        {price ? <div className="shrink-0">{price}</div> : null}
      </div>

      {note ? <div className="border-t pt-3">{note}</div> : null}

      {addons ? <div className="flex flex-wrap gap-1.5">{addons}</div> : null}

      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <div className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
          {meta}
        </div>
        {tags ? (
          <div className="flex shrink-0 items-center gap-1.5">{tags}</div>
        ) : null}
      </div>
    </div>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function AppointmentMobileCardSkeleton() {
  return (
    <div className="rounded-xl border bg-background">
      <AppointmentMobileCardLayout
        dateTime={
          <>
            <span>Mon, Jan 1</span>
            <span className="mx-1.5">·</span>
            <span className="font-semibold text-foreground">10:00 AM</span>
          </>
        }
        status={
          <Badge variant="success" size="sm">
            Confirmed
          </Badge>
        }
        title="Customer name"
        subtitle="Service name placeholder"
        price={
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-base font-semibold tabular-nums">$00.00</span>
            <span className="text-xs font-normal text-muted-foreground">
              SAVE10 −$5.00
            </span>
          </div>
        }
        note={
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Note
            </p>
            <p className="text-sm">Customer note placeholder text here</p>
          </div>
        }
        addons={
          <Badge variant="secondary" size="xs">
            Addon name
          </Badge>
        }
        meta={
          <>
            <div className="size-5 shrink-0 rounded-full bg-muted" />
            <span className="truncate">
              Member N.
              <span className="mx-1">·</span>1 hr, 0 min
            </span>
          </>
        }
        tags={
          <>
            <Badge variant="secondary" size="xs">
              Package name (−1)
            </Badge>
            <span className="inline-flex items-center gap-1 text-sm font-medium">
              <Video className="size-3.5" />
              Join meeting
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </>
        }
      />
    </div>
  );
}
