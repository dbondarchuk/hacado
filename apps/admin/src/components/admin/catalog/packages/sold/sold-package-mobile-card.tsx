"use client";

import { serializeAppointmentsSearchParams } from "@hacado/api-sdk/admin/search-params/appointments";
import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  appointmentStatuses,
  CustomerPackageListModel,
} from "@hacado/types/booking";
import {
  CustomerName,
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { DateTime } from "luxon";
import { SoldPackageCellAction } from "./cell-action";

const soldPackageAppointmentsHref = (customerPackageId: string) =>
  `/dashboard/appointments${serializeAppointmentsSearchParams({
    customerPackageId,
    status: [...appointmentStatuses],
  })}`;

export function SoldPackageMobileCard({
  data: pkg,
}: {
  data: CustomerPackageListModel;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();
  const href = `/dashboard/customers/${pkg.customerId}/packages`;

  const purchasedAt = DateTime.fromJSDate(new Date(pkg.purchasedAt)).setZone(
    timeZone,
  );

  const expiresAt = pkg.expiresAt
    ? DateTime.fromJSDate(new Date(pkg.expiresAt)).setZone(timeZone)
    : null;

  return (
    <MobileRowCard
      href={href}
      title={pkg.name}
      status={
        <Badge
          size="sm"
          variant={pkg.status === "active" ? "default" : "secondary"}
        >
          {t(`catalog.packages.sold.statusBadges.${pkg.status}`)}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            <div className="flex min-w-0 flex-col gap-0.5">
              {purchasedAt.isValid ? (
                <span>
                  {t("catalog.packages.customer.purchased", {
                    date: purchasedAt.toLocaleString(DateTime.DATE_MED, {
                      locale,
                    }),
                  })}
                </span>
              ) : null}
              {expiresAt?.isValid ? (
                <span>
                  {t("catalog.packages.customer.expires", {
                    date: expiresAt.toLocaleString(DateTime.DATE_MED, {
                      locale,
                    }),
                  })}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <SoldPackageCellAction pkg={pkg} />
            <MobileRowCardChevronLink href={href} label={pkg.name} />
          </div>
        </>
      }
    >
      <MobileRowCardDetail
        label={t("catalog.packages.sold.table.columns.price")}
      >
        {currencyFormat(pkg.price)}
      </MobileRowCardDetail>
      {pkg.customer ? (
        <Link href={href} variant="underline" className="truncate">
          <CustomerName customer={pkg.customer} />
        </Link>
      ) : null}
      <MobileRowCardDetail
        label={t("catalog.packages.sold.table.columns.remaining")}
      >
        <Link href={soldPackageAppointmentsHref(pkg._id)} variant="underline">
          {t("catalog.packages.customer.remaining", {
            remaining: pkg.remainingCredits,
            total: pkg.totalCredits,
          })}
        </Link>
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
