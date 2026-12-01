"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { AppointmentEntity } from "@hacado/types/booking";
import { CustomerListModel } from "@hacado/types/customers";
import { useAuth } from "@hacado/ui-admin/context";
import { CustomerName } from "@hacado/ui-admin/data-table";
import { Checkbox } from "@hacado/ui/checkbox";
import { cn } from "@hacado/ui/cn";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { hasPermission } from "@hacado/utils/permissions";
import { Row } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import type { ReactNode } from "react";
import { CellAction } from "./cell-action";

function formatAppointmentDateTime(
  appointment: AppointmentEntity,
  locale: string,
  timeZone: string,
) {
  let dateTime = DateTime.fromJSDate(new Date(appointment.dateTime)).setZone(
    timeZone,
  );

  if (!dateTime.isValid) {
    dateTime = DateTime.invalid("invalid");
  }

  return dateTime.isValid
    ? dateTime.toLocaleString(DateTime.DATETIME_MED, { locale })
    : "-";
}

export function CustomerMobileCardLayout({
  select,
  leading,
  title,
  contact,
  appointment,
  count,
  actions,
}: {
  select?: ReactNode;
  leading?: ReactNode;
  title: ReactNode;
  contact?: ReactNode;
  appointment?: ReactNode;
  count?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        {select}
        {leading}
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold">{title}</div>
          {contact ? (
            <div className="mt-0.5 min-w-0 text-sm text-muted-foreground">
              {contact}
            </div>
          ) : null}
        </div>
      </div>

      {appointment ? (
        <div className="break-words text-sm text-muted-foreground">
          {appointment}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <div className="min-w-0 break-words text-sm text-muted-foreground">
          {count}
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

export function CustomerMobileCard({
  data: customer,
  row,
}: {
  data: CustomerListModel;
  row: Row<CustomerListModel>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const { user } = useAuth();
  const canSelect =
    hasPermission(user, "customer", "delete") ||
    hasPermission(user, "customer", "merge");

  const appointment =
    customer.nextAppointment?.service != null
      ? t("customers.table.mobile.nextAppointment", {
          service: customer.nextAppointment.service.name,
          dateTime: formatAppointmentDateTime(
            customer.nextAppointment,
            locale,
            timeZone,
          ),
        })
      : customer.lastAppointment?.service != null
        ? t("customers.table.mobile.lastAppointment", {
            service: customer.lastAppointment.service.name,
            dateTime: formatAppointmentDateTime(
              customer.lastAppointment,
              locale,
              timeZone,
            ),
          })
        : null;

  return (
    <div className="relative overflow-hidden rounded-xl border bg-background">
      <Link
        href={`/dashboard/customers/${customer._id}`}
        variant="none"
        className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
        aria-label={customer.name}
      />
      <CustomerMobileCardLayout
        select={
          canSelect ? (
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label={t("customers.table.actions.selectRow")}
              className="relative z-10 self-start pointer-events-auto"
              onClick={(event) => event.stopPropagation()}
            />
          ) : undefined
        }
        leading={
          <img
            alt={customer.name}
            src={customer.avatar ?? "/unknown-person.png"}
            width={48}
            height={48}
            className="relative z-10 size-12 shrink-0 rounded-full object-cover pointer-events-none"
          />
        }
        title={
          <span className="relative z-10">
            <CustomerName customer={customer} />
          </span>
        }
        contact={
          <div className="relative z-10 flex min-w-0 flex-col gap-0.5">
            {customer.email ? (
              <span className="truncate">{customer.email}</span>
            ) : null}
            {customer.phone ? (
              <span className="truncate">{customer.phone}</span>
            ) : null}
            {!customer.email && !customer.phone ? <span>—</span> : null}
          </div>
        }
        appointment={
          appointment ? (
            <span className="relative z-10">{appointment}</span>
          ) : undefined
        }
        count={
          <span className="relative z-10">
            {customer.appointmentsCount != null
              ? t("customers.table.mobile.appointmentsCount", {
                  count: customer.appointmentsCount,
                })
              : "—"}
          </span>
        }
        actions={
          <div className="relative z-10 flex items-center gap-1 pointer-events-auto">
            <CellAction customer={customer} />
            <ChevronRight className="size-4 text-muted-foreground pointer-events-none" />
          </div>
        }
      />
    </div>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function CustomerMobileCardSkeleton() {
  return (
    <div className={cn("overflow-hidden rounded-xl border bg-background")}>
      <CustomerMobileCardLayout
        select={<div className="size-4 self-start rounded-sm border" />}
        leading={<div className="size-12 shrink-0 rounded-full bg-muted" />}
        title="Customer name"
        contact={
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate">email@example.com</span>
            <span className="truncate">+1 555 000 0000</span>
          </div>
        }
        appointment="Upcoming: Service on Jan 1, 2026, 10:00 AM"
        count="3 appointments"
        actions={<div className="size-8 rounded-md border" />}
      />
    </div>
  );
}
