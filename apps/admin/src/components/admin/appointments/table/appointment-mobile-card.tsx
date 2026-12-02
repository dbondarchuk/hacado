"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  Appointment,
  isAppointmentCoveredByPackage,
  isClosedAppointmentStatus,
} from "@hacado/types/booking";
import {
  AppointmentDeclineDialog,
  AppointmentRescheduleDialog,
  changeStatus,
  SubscriptionPastDueDialog,
} from "@hacado/ui-admin-kit/appointments";
import { useAuth } from "@hacado/ui-admin/context";
import {
  CustomerName,
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Avatar, AvatarFallback, AvatarImage } from "@hacado/ui/avatar";
import { Badge, BadgeProps } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Link } from "@hacado/ui/link";
import { canUpdateAppointment } from "@hacado/utils/permissions";
import { durationToTime } from "@hacado/utils/time";
import {
  CalendarCheck,
  CalendarCheck2,
  CalendarClock,
  CalendarCog,
  CalendarSearch,
  CalendarX,
  CalendarX2,
  MoreHorizontal,
  UserX,
  Video,
} from "lucide-react";
import { DateTime } from "luxon";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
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

function AppointmentMobileCardActions({
  appointment,
}: {
  appointment: Appointment;
}) {
  const t = useI18n("admin");
  const router = useRouter();
  const { user } = useAuth();
  const canUpdate = canUpdateAppointment(user, appointment.memberId);
  const isOpen = !isClosedAppointmentStatus(appointment.status);

  const [isDeclineDialogOpen, setIsDeclineDialogOpen] = React.useState(false);
  const [isRescheduleDialogOpen, setIsRescheduleDialogOpen] =
    React.useState(false);

  const [isPastDueDialogOpen, setIsPastDueDialogOpen] = React.useState(false);
  const [isConfirming, setIsConfirming] = React.useState(false);

  if (!canUpdate || !isOpen) {
    return null;
  }

  const confirmAppointment = () => {
    void changeStatus(
      appointment._id,
      "confirmed",
      t,
      setIsConfirming,
      router.refresh,
      undefined,
      undefined,
      undefined,
      () => setIsPastDueDialogOpen(true),
    );
  };

  return (
    <>
      {isDeclineDialogOpen ? (
        <AppointmentDeclineDialog
          appointment={appointment}
          open
          onClose={() => setIsDeclineDialogOpen(false)}
        />
      ) : null}
      {isRescheduleDialogOpen ? (
        <AppointmentRescheduleDialog
          appointment={appointment}
          open
          onOpenChange={(open) => {
            if (!open) setIsRescheduleDialogOpen(false);
          }}
        />
      ) : null}
      {isPastDueDialogOpen ? (
        <SubscriptionPastDueDialog
          open
          onOpenChange={(open) => {
            if (!open) setIsPastDueDialogOpen(false);
          }}
        />
      ) : null}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            disabled={isConfirming}
            aria-label={t("common.openMenu")}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{t("common.buttons.more")}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {appointment.status === "pending" ? (
            <DropdownMenuItem
              disabled={isConfirming}
              onClick={confirmAppointment}
            >
              <CalendarCheck2 className="size-4" />
              {t("appointments.view.confirm")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onClick={() => setIsRescheduleDialogOpen(true)}>
            <CalendarSearch className="size-4" />
            {t("appointments.view.reschedule")}
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <NextLink
              href={`/dashboard/appointments/${appointment._id}/edit`}
              className="inline-flex w-full items-center gap-2"
            >
              <CalendarCog className="size-4" />
              {t("appointments.view.edit")}
            </NextLink>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setIsDeclineDialogOpen(true)}
            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
          >
            <CalendarX2 className="size-4" />
            {t("appointments.view.decline")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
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

  const appointmentDateTime = DateTime.fromJSDate(
    new Date(appointment.dateTime),
  ).setZone(timeZone);

  const requestedAt = DateTime.fromJSDate(
    new Date(appointment.createdAt),
  ).setZone(timeZone);

  const memberName = shortMemberName(appointment);
  const memberDisplayName =
    appointment.member?.name || appointment.member?.email || "-";

  const packageText = packageLabel(
    appointment,
    t("appointments.table.columns.packageRestored"),
  );

  return (
    <MobileRowCard
      href={`/dashboard/appointments/${appointment._id}`}
      title={appointment.service.name}
      status={<StatusBadge appointment={appointment} />}
      footer={
        <>
          <div className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            {t("appointments.table.columns.requestedAt")}{" "}
            {requestedAt.isValid
              ? requestedAt.toLocaleString(DateTime.DATETIME_MED, { locale })
              : "-"}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {packageText ? (
              <Badge
                variant="secondary"
                size="xs"
                className="max-w-36 truncate"
              >
                {packageText}
              </Badge>
            ) : null}
            {appointment.meetingInformation?.url ? (
              <Link
                href={appointment.meetingInformation.url}
                target="_blank"
                rel="noopener noreferrer"
                variant="none"
                size="sm"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary"
              >
                <Video className="size-3.5" />
                {t("appointments.table.columns.meetingLink")}
              </Link>
            ) : null}
            <AppointmentMobileCardActions appointment={appointment} />
            <MobileRowCardChevronLink
              href={`/dashboard/appointments/${appointment._id}`}
              label={appointment.service.name}
            />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("appointments.table.columns.customer")}>
        <Link
          href={`/dashboard/customers/${appointment.customerId}`}
          variant="underline"
          className="truncate"
        >
          <CustomerName customer={appointment.customer} />
        </Link>
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("appointments.table.columns.dateTime")}>
        {appointmentDateTime.isValid
          ? appointmentDateTime.toLocaleString(
              DateTime.DATETIME_MED_WITH_WEEKDAY,
              { locale },
            )
          : "-"}
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("appointments.table.columns.duration")}>
        {t("common.timeDuration", durationToTime(appointment.totalDuration))}
      </MobileRowCardDetail>
      {appointment.totalPrice && !isAppointmentCoveredByPackage(appointment) ? (
        <MobileRowCardDetail label={t("appointments.table.columns.price")}>
          <span className="tabular-nums">
            {currencyFormat(appointment.totalPrice)}
          </span>
          {appointment.discount ? (
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              {appointment.discount.code}{" "}
              {currencyFormat(-1 * appointment.discount.discountAmount)}
            </span>
          ) : null}
        </MobileRowCardDetail>
      ) : appointment.discount ? (
        <MobileRowCardDetail label={t("appointments.table.columns.discount")}>
          {appointment.discount.code}{" "}
          {currencyFormat(-1 * appointment.discount.discountAmount)}
        </MobileRowCardDetail>
      ) : null}
      <MobileRowCardDetail label={t("appointments.table.columns.member")}>
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Avatar className="size-5 shrink-0">
            <AvatarImage
              src={appointment.member?.image ?? undefined}
              alt={memberDisplayName}
            />
            <AvatarFallback className="text-[10px]">
              {memberInitials(memberDisplayName)}
            </AvatarFallback>
          </Avatar>
          <span className="truncate">{memberName}</span>
        </span>
      </MobileRowCardDetail>
      {appointment.note ? (
        <div className="mt-1 flex flex-col gap-1 border-t pt-2">
          <p className="text-xs font-medium uppercase tracking-wide">
            {t("appointments.table.columns.note")}
          </p>
          <p className="whitespace-pre-wrap text-foreground">
            {appointment.note.length > 80
              ? `${appointment.note.substring(0, 80)}...`
              : appointment.note}
          </p>
        </div>
      ) : null}
      {appointment.addons?.length ? (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {appointment.addons.map((addon) => (
            <Badge key={addon._id} variant="secondary" size="xs">
              {addon.name}
            </Badge>
          ))}
        </div>
      ) : null}
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function AppointmentMobileCardSkeleton() {
  return (
    <MobileRowCard
      title="Service name placeholder"
      status={
        <Badge variant="success" size="sm">
          Confirmed
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            Requested at Mon, Jan 1, 9:00 AM
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Badge variant="secondary" size="xs">
              Package name (−1)
            </Badge>
            <div className="size-8 rounded-md border" />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label="Customer">Customer name</MobileRowCardDetail>
      <MobileRowCardDetail label="Date & time">
        Mon, Jan 1, 10:00 AM
      </MobileRowCardDetail>
      <MobileRowCardDetail label="Duration">1 hr, 0 min</MobileRowCardDetail>
      <MobileRowCardDetail label="Price">$00.00</MobileRowCardDetail>
      <MobileRowCardDetail label="Member">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <div className="size-5 shrink-0 rounded-full bg-muted" />
          <span className="truncate">Member N.</span>
        </span>
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
