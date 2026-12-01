"use client";

import { useI18n } from "@hacado/i18n/client";
import { ServiceField } from "@hacado/types/booking";
import { IdName } from "@hacado/types/services";
import { Checkbox } from "@hacado/ui/checkbox";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { CatalogMobileCardLayout } from "../../catalog-mobile-card-layout";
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
  const label = field.data.label || field.name;
  const addons = field.addons ?? [];
  const options = field.options ?? [];

  return (
    <div className="relative overflow-hidden rounded-xl border bg-background">
      <Link
        href={`/dashboard/catalog/fields/${field._id}`}
        variant="none"
        className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
        aria-label={label}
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
        title={<span className="relative z-10">{label}</span>}
        details={
          <>
            <span className="relative z-10">
              {t(`common.labels.fieldType.${field.type}`)}
            </span>
            {field.data.label && field.data.label !== field.name ? (
              <span className="relative z-10 truncate font-mono text-xs">
                {field.name}
              </span>
            ) : null}
          </>
        }
        meta={
          <div className="relative z-10 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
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
          </div>
        }
        actions={
          <div className="relative z-10 flex items-center gap-1 pointer-events-auto">
            <CellAction field={field} />
            <ChevronRight className="size-4 text-muted-foreground pointer-events-none" />
          </div>
        }
      />
    </div>
  );
}
