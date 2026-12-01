"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { Page } from "@hacado/types/pages";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import { CellAction } from "./cell-action";

export function PageMobileCard({
  data: page,
  row,
}: {
  data: Page;
  row: Row<Page>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const href = `/dashboard/pages/${page._id}`;
  const canSelect = page.slug !== "home";

  const updatedAt = DateTime.fromJSDate(new Date(page.updatedAt)).setZone(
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
            aria-label={t("pages.table.actions.selectRow")}
          />
        ) : undefined
      }
      title={page.title}
      status={
        <Badge size="sm" variant={page.published ? "default" : "secondary"}>
          {page.published
            ? t("pages.table.filters.published")
            : t("pages.table.filters.draft")}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {updatedAt.isValid
              ? t("pages.table.mobile.updatedAt", {
                  date: updatedAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction page={page} />
            <MobileRowCardChevronLink href={href} label={page.title} />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("pages.table.columns.slug")}>
        <code className="font-mono text-sm">/{page.slug}</code>
      </MobileRowCardDetail>
      {page.tags?.length ? (
        <MobileRowCardDetail label={t("pages.table.columns.tags")}>
          {page.tags.join(", ")}
        </MobileRowCardDetail>
      ) : null}
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function PageMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Page title"
      status={<div className="h-5 w-16 rounded-full border" />}
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Updated Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Slug">
        <code className="font-mono text-sm">/page-slug</code>
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
