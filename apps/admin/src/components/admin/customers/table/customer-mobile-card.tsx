"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { AppointmentEntity } from "@hacado/types/booking";
import { CustomerListModel } from "@hacado/types/customers";
import { useAuth } from "@hacado/ui-admin/context";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { hasPermission } from "@hacado/utils/permissions";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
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
    <MobileRowCard
      href={`/dashboard/customers/${customer._id}`}
      select={
        canSelect ? (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={t("customers.table.actions.selectRow")}
          />
        ) : undefined
      }
      title={customer.name}
      status={
        customer.isDeleted ? (
          <Badge size="sm" variant="secondary">
            {t("customers.deletedCustomer")}
          </Badge>
        ) : undefined
      }
      footer={
        <>
          <div className="min-w-0 flex-1 break-words text-sm text-muted-foreground">
            {customer.appointmentsCount != null
              ? t("customers.table.mobile.appointmentsCount", {
                  count: customer.appointmentsCount,
                })
              : "—"}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction customer={customer} />
            <MobileRowCardChevronLink
              href={`/dashboard/customers/${customer._id}`}
              label={customer.name}
            />
          </div>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <img
            alt={customer.name}
            src={customer.avatar ?? "/unknown-person.png"}
            width={40}
            height={40}
            className="size-10 shrink-0 rounded-full object-cover"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {customer.email ? (
              <span className="truncate">{customer.email}</span>
            ) : null}
            {customer.phone ? (
              <span className="truncate">{customer.phone}</span>
            ) : null}
            {!customer.email && !customer.phone ? <span>-</span> : null}
          </div>
        </div>
        {appointment ? <span className="mt-1">{appointment}</span> : null}
      </div>
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function CustomerMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Customer name"
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            3 appointments
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div className="size-10 shrink-0 rounded-full bg-muted" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate">email@example.com</span>
          <span className="truncate">+1 555 000 0000</span>
          <span className="mt-1">
            Upcoming: Service on Jan 1, 2026, 10:00 AM
          </span>
        </div>
      </div>
    </MobileRowCard>
  );
}
