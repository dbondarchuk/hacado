"use client";

import { useI18n } from "@hacado/i18n/client";
import { AppointmentPackageListModel } from "@hacado/types/booking";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { CellAction } from "./cell-action";

export function PackageMobileCard({
  data: pkg,
  row,
}: {
  data: AppointmentPackageListModel;
  row: Row<AppointmentPackageListModel>;
}) {
  const t = useI18n("admin");
  const currencyFormat = useCurrencyFormat();
  const credits = pkg.items.reduce((sum, item) => sum + item.credits, 0);

  return (
    <MobileRowCard
      href={`/dashboard/catalog/packages/${pkg._id}`}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("common.selectRow")}
        />
      }
      title={pkg.name}
      status={
        <Badge
          size="sm"
          variant={pkg.status === "active" ? "default" : "secondary"}
        >
          {t(`catalog.packages.table.statusBadges.${pkg.status}`)}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            <Link
              href={`/dashboard/catalog/packages/sold?packageId=${pkg._id}`}
              variant="underline"
            >
              {t("catalog.packages.table.mobile.soldCount", {
                count: pkg.soldCount,
              })}
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction pkg={pkg} />
            <MobileRowCardChevronLink
              href={`/dashboard/catalog/packages/${pkg._id}`}
              label={pkg.name}
            />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("catalog.packages.table.columns.price")}>
        {currencyFormat(pkg.price)}
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("catalog.packages.table.columns.credits")}>
        {t("catalog.packages.table.mobile.credits", { count: credits })}
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
