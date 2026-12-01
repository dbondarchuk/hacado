"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { AppointmentAddon } from "@hacado/types/booking";
import { IdName } from "@hacado/types/services";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { durationToTime } from "@hacado/utils/time";
import { Row } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import { CatalogMobileCardLayout } from "../../catalog-mobile-card-layout";
import { CatalogRelatedItemsDialog } from "../../catalog-related-items-dialog";
import { CellAction } from "./cell-action";

export function AddonMobileCard({
  data: addon,
  row,
}: {
  data: AppointmentAddon & { options?: IdName[] };
  row: Row<AppointmentAddon & { options?: IdName[] }>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();
  const options = addon.options ?? [];

  const updatedAt = DateTime.fromJSDate(new Date(addon.updatedAt)).setZone(
    timeZone,
  );

  const updatedLabel = updatedAt.isValid
    ? t("catalog.addons.table.mobile.updatedAt", {
        date: updatedAt.toLocaleString(DateTime.DATETIME_MED, { locale }),
      })
    : null;

  const durationLabel =
    addon.duration != null
      ? t("common.timeDuration", durationToTime(addon.duration))
      : null;

  const priceLabel =
    addon.price == null || addon.price === 0
      ? t("common.free")
      : currencyFormat(addon.price);

  return (
    <div className="relative overflow-hidden rounded-xl border bg-background">
      <Link
        href={`/dashboard/catalog/addons/${addon._id}`}
        variant="none"
        className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
        aria-label={addon.name}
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
        title={<span className="relative z-10">{addon.name}</span>}
        status={
          <span className="relative z-10 text-base font-semibold tabular-nums">
            {priceLabel}
          </span>
        }
        details={
          durationLabel ? (
            <span className="relative z-10">{durationLabel}</span>
          ) : undefined
        }
        meta={
          <div className="relative z-10 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <CatalogRelatedItemsDialog
              title={t("catalog.addons.table.columns.optionsInDialog", {
                name: addon.name,
              })}
              items={options}
              hrefFor={(item) => `/dashboard/catalog/services/${item._id}`}
              triggerLabel={t("catalog.addons.table.mobile.servicesCount", {
                count: options.length,
              })}
            />
            {updatedLabel ? <span>{updatedLabel}</span> : null}
          </div>
        }
        actions={
          <div className="relative z-10 flex items-center gap-1 pointer-events-auto">
            <CellAction addon={addon} />
            <ChevronRight className="size-4 text-muted-foreground pointer-events-none" />
          </div>
        }
      />
    </div>
  );
}
