"use client";

import { newAppointmentHrefForCustomerPackage } from "@/components/admin/catalog/packages/new-appointment-href";
import { serializeAppointmentsSearchParams } from "@hacado/api-sdk/admin/search-params/appointments";
import { useI18n, useLocale } from "@hacado/i18n/client";
import type { AdminKeys } from "@hacado/i18n/keys";
import {
  appointmentStatuses,
  CustomerPackageListModel,
} from "@hacado/types/booking";
import {
  AdjustPackageCreditsDialog,
  canAdjustCustomerPackageCredits,
  CancelCustomerPackageDialog,
  ReactivateCustomerPackageDialog,
} from "@hacado/ui-admin-kit/packages";
import { Badge, type BadgeProps } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useTimeZone } from "@hacado/ui/context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Link } from "@hacado/ui/link";
import { CalendarDays, CalendarPlus, MoreHorizontal } from "lucide-react";
import { DateTime } from "luxon";
import NextLink from "next/link";
import type { ReactNode } from "react";

function formatPackageDate(
  value: Date | undefined,
  locale: string,
  timeZone: string,
) {
  if (!value) return null;

  let dateTime = DateTime.fromJSDate(new Date(value)).setZone(timeZone);

  if (!dateTime.isValid) {
    dateTime = DateTime.invalid("invalid");
  }

  return dateTime.isValid
    ? dateTime.toLocaleString(DateTime.DATETIME_MED, { locale })
    : null;
}

function statusBadgeVariant(
  status: CustomerPackageListModel["status"],
): BadgeProps["variant"] {
  switch (status) {
    case "active":
      return "success";
    case "pending":
      return "warning";
    case "cancelled":
    case "expired":
    case "exhausted":
      return "secondary";
    default:
      return "outline";
  }
}

export function CustomerPackageCardLayout({
  title,
  status,
  details,
  actions,
}: {
  title: ReactNode;
  status: ReactNode;
  details: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 truncate text-base font-semibold">
          {title}
        </div>
        {status}
      </div>

      <div className="flex min-w-0 flex-col gap-0.5 text-sm text-muted-foreground">
        {details}
      </div>

      <div className="w-full border-t pt-3">{actions}</div>
    </div>
  );
}

function CustomerPackageCardActions({
  pkg,
}: {
  pkg: CustomerPackageListModel;
}) {
  const t = useI18n("admin");
  const isCancelled = pkg.status === "cancelled";
  const canAdjust = canAdjustCustomerPackageCredits(pkg);
  const newAppointmentHref = newAppointmentHrefForCustomerPackage(pkg);
  const appointmentsHref = `/dashboard/appointments${serializeAppointmentsSearchParams(
    {
      customerPackageId: pkg._id,
      status: [...appointmentStatuses],
    },
  )}`;

  const scheduleAction = newAppointmentHref ? (
    <Link button href={newAppointmentHref} variant="primary" size="sm">
      <CalendarPlus className="size-4" />
      {t("catalog.packages.customer.scheduleAppointment")}
    </Link>
  ) : null;

  const viewAppointmentsAction = (
    <Link button href={appointmentsHref} variant="outline" size="sm">
      <CalendarDays className="size-4" />
      {t("catalog.packages.customer.viewAppointments")}
    </Link>
  );

  const primary = scheduleAction ?? viewAppointmentsAction;
  // Everything except the primary button goes in the overflow menu.
  const overflowCount =
    (scheduleAction ? 1 : 0) +
    (canAdjust ? 1 : 0) +
    1; /* cancel | reactivate */

  return (
    <>
      <div className="flex w-full items-center justify-between gap-2 md:hidden">
        {primary}
        {overflowCount > 0 ? (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="size-8 p-0"
              >
                <span className="sr-only">
                  {t("catalog.packages.table.cellAction.actions")}
                </span>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                {t("catalog.packages.table.cellAction.actions")}
              </DropdownMenuLabel>
              {scheduleAction ? (
                <DropdownMenuItem asChild>
                  <NextLink href={appointmentsHref}>
                    <CalendarDays className="size-3.5" />
                    {t("catalog.packages.customer.viewAppointments")}
                  </NextLink>
                </DropdownMenuItem>
              ) : null}
              {scheduleAction ? <DropdownMenuSeparator /> : null}
              {canAdjust ? (
                <AdjustPackageCreditsDialog pkg={pkg}>
                  <DropdownMenuItem
                    onSelect={(event) => event.preventDefault()}
                  >
                    {t("catalog.packages.adjust.title")}
                  </DropdownMenuItem>
                </AdjustPackageCreditsDialog>
              ) : null}
              {isCancelled ? (
                <ReactivateCustomerPackageDialog pkg={pkg}>
                  <DropdownMenuItem
                    onSelect={(event) => event.preventDefault()}
                  >
                    {t("catalog.packages.customer.reactivate.button")}
                  </DropdownMenuItem>
                </ReactivateCustomerPackageDialog>
              ) : (
                <CancelCustomerPackageDialog pkg={pkg}>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={(event) => event.preventDefault()}
                  >
                    {t("catalog.packages.customer.cancel.button")}
                  </DropdownMenuItem>
                </CancelCustomerPackageDialog>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <div className="hidden flex-wrap items-center gap-2 md:flex">
        {scheduleAction}
        {viewAppointmentsAction}
        {canAdjust ? <AdjustPackageCreditsDialog pkg={pkg} /> : null}
        {isCancelled ? (
          <ReactivateCustomerPackageDialog pkg={pkg} />
        ) : (
          <CancelCustomerPackageDialog pkg={pkg} />
        )}
      </div>
    </>
  );
}

export function CustomerPackageCard({
  pkg,
}: {
  pkg: CustomerPackageListModel;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const purchasedLabel = formatPackageDate(pkg.purchasedAt, locale, timeZone);
  const expiresLabel = formatPackageDate(pkg.expiresAt, locale, timeZone);

  return (
    <div
      id={`package-${pkg._id}`}
      className="overflow-hidden rounded-xl border bg-background"
    >
      <CustomerPackageCardLayout
        title={pkg.name}
        status={
          <Badge variant={statusBadgeVariant(pkg.status)} size="sm">
            {t(`catalog.packages.sold.statusBadges.${pkg.status}` as AdminKeys)}
          </Badge>
        }
        details={
          <>
            <span>
              {t("catalog.packages.customer.remaining", {
                remaining: pkg.remainingCredits,
                total: pkg.totalCredits,
              })}
            </span>
            <span>
              {t("catalog.packages.customer.used", {
                used: pkg.usedCredits,
                total: pkg.totalCredits,
              })}
            </span>
            {purchasedLabel ? (
              <span>
                {t("catalog.packages.customer.purchased", {
                  date: purchasedLabel,
                })}
              </span>
            ) : null}
            {expiresLabel ? (
              <span>
                {t("catalog.packages.customer.expires", {
                  date: expiresLabel,
                })}
              </span>
            ) : null}
          </>
        }
        actions={<CustomerPackageCardActions pkg={pkg} />}
      />
    </div>
  );
}

export function CustomerPackageCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <CustomerPackageCardLayout
        title={<div className="h-5 w-40 max-w-full rounded bg-muted" />}
        status={<div className="h-5 w-16 shrink-0 rounded-full bg-muted" />}
        details={
          <>
            <div className="h-4 w-48 max-w-full rounded bg-muted" />
            <div className="h-4 w-40 max-w-full rounded bg-muted" />
            <div className="h-4 w-44 max-w-full rounded bg-muted" />
          </>
        }
        actions={
          <>
            <div className="h-8 w-36 rounded-md border" />
            <div className="size-8 rounded-md border" />
          </>
        }
      />
    </div>
  );
}
