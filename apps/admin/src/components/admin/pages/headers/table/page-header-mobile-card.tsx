"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { PageHeaderListModel } from "@hacado/types/pages";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import { CellAction } from "./cell-action";

export function PageHeaderMobileCard({
  data: pageHeader,
  row,
}: {
  data: PageHeaderListModel;
  row: Row<PageHeaderListModel>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const href = `/dashboard/pages/headers/${pageHeader._id}`;
  const canSelect = pageHeader.usedCount <= 0;

  const updatedAt = DateTime.fromJSDate(new Date(pageHeader.updatedAt)).setZone(
    timeZone,
  );

  return (
    <MobileRowCard
      href={href}
      select={
        canSelect ? (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={t("pages.headers.table.actions.selectRow")}
          />
        ) : undefined
      }
      title={pageHeader.name}
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {updatedAt.isValid
              ? t("pages.headers.table.mobile.updatedAt", {
                  date: updatedAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction pageHeader={pageHeader} />
            <MobileRowCardChevronLink href={href} label={pageHeader.name} />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("pages.headers.table.columns.usedCount")}>
        {t("pages.headers.usedOnPages", { count: pageHeader.usedCount || 0 })}
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function PageHeaderMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Header name"
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Updated Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Used in pages">
        Used on 2 pages
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
