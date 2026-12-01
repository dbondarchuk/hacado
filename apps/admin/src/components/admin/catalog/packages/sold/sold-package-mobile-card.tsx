"use client";

import { serializeAppointmentsSearchParams } from "@hacado/api-sdk/admin/search-params/appointments";
import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  appointmentStatuses,
  CustomerPackageListModel,
} from "@hacado/types/booking";
import { CustomerName } from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import { CatalogMobileCardLayout } from "../../catalog-mobile-card-layout";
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

  const purchasedAt = DateTime.fromJSDate(new Date(pkg.purchasedAt)).setZone(
    timeZone,
  );

  const expiresAt = pkg.expiresAt
    ? DateTime.fromJSDate(new Date(pkg.expiresAt)).setZone(timeZone)
    : null;

  const purchasedLabel = purchasedAt.isValid
    ? t("catalog.packages.customer.purchased", {
        date: purchasedAt.toLocaleString(DateTime.DATE_MED, { locale }),
      })
    : null;

  const expiresLabel = expiresAt?.isValid
    ? t("catalog.packages.customer.expires", {
        date: expiresAt.toLocaleString(DateTime.DATE_MED, { locale }),
      })
    : null;

  return (
    <div className="relative overflow-hidden rounded-xl border bg-background">
      <Link
        href={`/dashboard/customers/${pkg.customerId}/packages`}
        variant="none"
        className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
        aria-label={pkg.name}
      />
      <CatalogMobileCardLayout
        title={<span className="relative z-10">{pkg.name}</span>}
        status={
          <>
            <Badge
              size="sm"
              variant={pkg.status === "active" ? "default" : "secondary"}
              className="relative z-10"
            >
              {t(`catalog.packages.sold.statusBadges.${pkg.status}`)}
            </Badge>
            <span className="relative z-10 text-base font-semibold tabular-nums">
              {currencyFormat(pkg.price)}
            </span>
          </>
        }
        subtitle={
          pkg.customer ? (
            <Link
              href={`/dashboard/customers/${pkg.customerId}/packages`}
              variant="underline"
              className="relative z-10 pointer-events-auto truncate"
            >
              <CustomerName customer={pkg.customer} />
            </Link>
          ) : undefined
        }
        details={
          <Link
            href={soldPackageAppointmentsHref(pkg._id)}
            variant="underline"
            className="relative z-10 pointer-events-auto"
          >
            {t("catalog.packages.customer.remaining", {
              remaining: pkg.remainingCredits,
              total: pkg.totalCredits,
            })}
          </Link>
        }
        meta={
          purchasedLabel || expiresLabel ? (
            <div className="relative z-10 flex min-w-0 flex-col gap-0.5">
              {purchasedLabel ? <span>{purchasedLabel}</span> : null}
              {expiresLabel ? <span>{expiresLabel}</span> : null}
            </div>
          ) : undefined
        }
        actions={
          <div className="relative z-10 flex items-center gap-1 pointer-events-auto">
            <SoldPackageCellAction pkg={pkg} />
            <ChevronRight className="size-4 text-muted-foreground pointer-events-none" />
          </div>
        }
      />
    </div>
  );
}
