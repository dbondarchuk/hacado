"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { ServiceField } from "@hacado/types/booking";
import { IdName } from "@hacado/types/services";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import { CatalogRelatedItemsDialog } from "../../catalog-related-items-dialog";
import { CellAction } from "./cell-action";

export function FieldMobileCard({
  data: field,
  row,
}: {
  data: ServiceField & { addons?: IdName[]; options?: IdName[] };
  row: Row<ServiceField & { addons?: IdName[]; options?: IdName[] }>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const label = field.data.label || field.name;
  const addons = field.addons ?? [];
  const options = field.options ?? [];

  const updatedAt = DateTime.fromJSDate(new Date(field.updatedAt)).setZone(
    timeZone,
  );

  return (
    <MobileRowCard
      href={`/dashboard/catalog/fields/${field._id}`}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("common.selectRow")}
        />
      }
      title={label}
      footer={
        <>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <CatalogRelatedItemsDialog
              title={t("catalog.fields.table.columns.addonsInDialog", {
                label: field.data.label,
              })}
              items={addons}
              hrefFor={(item) => `/dashboard/catalog/addons/${item._id}`}
              triggerLabel={t("catalog.fields.table.mobile.addonsCount", {
                count: addons.length,
              })}
            />
            <CatalogRelatedItemsDialog
              title={t("catalog.fields.table.columns.optionsInDialog", {
                label: field.data.label,
              })}
              items={options}
              hrefFor={(item) => `/dashboard/catalog/services/${item._id}`}
              triggerLabel={t("catalog.fields.table.mobile.servicesCount", {
                count: options.length,
              })}
            />
            {updatedAt.isValid ? (
              <span>
                {t("catalog.fields.table.mobile.updatedAt", {
                  date: updatedAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })}
              </span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction field={field} />
            <MobileRowCardChevronLink
              href={`/dashboard/catalog/fields/${field._id}`}
              label={label}
            />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("catalog.fields.table.columns.type")}>
        {t(`common.labels.fieldType.${field.type}`)}
      </MobileRowCardDetail>
      {field.data.label && field.data.label !== field.name ? (
        <MobileRowCardDetail label={t("catalog.fields.table.columns.name")}>
          <span className="truncate font-mono text-xs">{field.name}</span>
        </MobileRowCardDetail>
      ) : null}
    </MobileRowCard>
  );
}
