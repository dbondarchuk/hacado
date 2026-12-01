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
import {
  MobileRowCard,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge, type BadgeProps } from "@hacado/ui/badge";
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
import { CalendarDays, CalendarPlus, MoreHorizontal } from "lucide-react";
import { DateTime } from "luxon";
import NextLink from "next/link";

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

  return (
    <>
      <div className="flex w-full items-center justify-between gap-2 md:hidden">
        {primary}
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
                <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
                  {t("catalog.packages.adjust.title")}
                </DropdownMenuItem>
              </AdjustPackageCreditsDialog>
            ) : null}
            {isCancelled ? (
              <ReactivateCustomerPackageDialog pkg={pkg}>
                <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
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
  const currencyFormat = useCurrencyFormat();
  const purchasedLabel = formatPackageDate(pkg.purchasedAt, locale, timeZone);
  const expiresLabel = formatPackageDate(pkg.expiresAt, locale, timeZone);
  const appointmentsHref = `/dashboard/appointments${serializeAppointmentsSearchParams(
    {
      customerPackageId: pkg._id,
      status: [...appointmentStatuses],
    },
  )}`;

  return (
    <div id={`package-${pkg._id}`}>
      <MobileRowCard
        href={appointmentsHref}
        title={pkg.name}
        status={
          <Badge variant={statusBadgeVariant(pkg.status)} size="sm">
            {t(`catalog.packages.sold.statusBadges.${pkg.status}` as AdminKeys)}
          </Badge>
        }
        footer={<CustomerPackageCardActions pkg={pkg} />}
      >
        <MobileRowCardDetail
          label={t("catalog.packages.sold.table.columns.price")}
        >
          {currencyFormat(pkg.price)}
        </MobileRowCardDetail>
        <MobileRowCardDetail
          label={t("catalog.packages.sold.table.columns.used")}
        >
          {t("catalog.packages.customer.used", {
            used: pkg.usedCredits,
            total: pkg.totalCredits,
          })}
        </MobileRowCardDetail>
        {purchasedLabel ? (
          <MobileRowCardDetail
            label={t("catalog.packages.sold.table.columns.purchasedAt")}
          >
            {purchasedLabel}
          </MobileRowCardDetail>
        ) : null}
        {expiresLabel ? (
          <MobileRowCardDetail
            label={t("catalog.packages.sold.table.columns.expiresAt")}
          >
            {expiresLabel}
          </MobileRowCardDetail>
        ) : null}
      </MobileRowCard>
    </div>
  );
}

export function CustomerPackageCardSkeleton() {
  return (
    <MobileRowCard
      title={<div className="h-4 w-40 max-w-full rounded bg-muted" />}
      status={<div className="h-5 w-16 shrink-0 rounded-full bg-muted" />}
      footer={
        <>
          <div className="h-8 w-36 rounded-md border" />
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <div className="h-4 w-20 rounded bg-muted" />
      <div className="h-4 w-48 max-w-full rounded bg-muted" />
      <div className="h-4 w-40 max-w-full rounded bg-muted" />
      <div className="h-4 w-44 max-w-full rounded bg-muted" />
    </MobileRowCard>
  );
}
