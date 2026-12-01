"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { AppointmentAddon } from "@hacado/types/booking";
import { IdName } from "@hacado/types/services";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { durationToTime } from "@hacado/utils/time";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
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

  return (
    <MobileRowCard
      href={`/dashboard/catalog/addons/${addon._id}`}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("common.selectRow")}
        />
      }
      title={addon.name}
      footer={
        <>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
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
            {updatedAt.isValid ? (
              <span>
                {t("catalog.addons.table.mobile.updatedAt", {
                  date: updatedAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })}
              </span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction addon={addon} />
            <MobileRowCardChevronLink
              href={`/dashboard/catalog/addons/${addon._id}`}
              label={addon.name}
            />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("catalog.addons.form.price")}>
        {addon.price == null || addon.price === 0
          ? t("common.free")
          : currencyFormat(addon.price)}
      </MobileRowCardDetail>
      {addon.duration != null ? (
        <MobileRowCardDetail label={t("catalog.addons.form.duration")}>
          {t("common.timeDuration", durationToTime(addon.duration))}
        </MobileRowCardDetail>
      ) : null}
    </MobileRowCard>
  );
}
