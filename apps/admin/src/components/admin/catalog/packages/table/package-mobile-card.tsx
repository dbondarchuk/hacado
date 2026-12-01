"use client";

import { useI18n } from "@hacado/i18n/client";
import { AppointmentPackageListModel } from "@hacado/types/booking";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { CatalogMobileCardLayout } from "../../catalog-mobile-card-layout";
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
    <div className="relative overflow-hidden rounded-xl border bg-background">
      <Link
        href={`/dashboard/catalog/packages/${pkg._id}`}
        variant="none"
        className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
        aria-label={pkg.name}
      />
      <CatalogMobileCardLayout
        select={
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={t("common.selectRow")}
            className="relative z-10 pointer-events-auto"
            onClick={(event) => event.stopPropagation()}
          />
        }
        title={<span className="relative z-10">{pkg.name}</span>}
        status={
          <Badge
            size="sm"
            variant={pkg.status === "active" ? "default" : "secondary"}
            className="relative z-10"
          >
            {t(`catalog.packages.table.statusBadges.${pkg.status}`)}
          </Badge>
        }
        details={
          <>
            <span className="relative z-10 font-medium text-foreground">
              {currencyFormat(pkg.price)}
            </span>
            <span className="relative z-10">
              {t("catalog.packages.table.mobile.credits", { count: credits })}
            </span>
          </>
        }
        meta={
          <Link
            href={`/dashboard/catalog/packages/sold?packageId=${pkg._id}`}
            variant="underline"
            className="relative z-10 pointer-events-auto"
          >
            {t("catalog.packages.table.mobile.soldCount", {
              count: pkg.soldCount,
            })}
          </Link>
        }
        actions={
          <div className="relative z-10 flex items-center gap-1 pointer-events-auto">
            <CellAction pkg={pkg} />
            <ChevronRight className="size-4 text-muted-foreground pointer-events-none" />
          </div>
        }
      />
    </div>
  );
}
