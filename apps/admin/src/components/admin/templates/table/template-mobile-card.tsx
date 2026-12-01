"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { TemplateListModel } from "@hacado/types/templates";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import { CellAction } from "./cell-action";

export function TemplateMobileCard({
  data: template,
  row,
}: {
  data: TemplateListModel;
  row: Row<TemplateListModel>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const href = `/dashboard/templates/${template._id}`;

  const updatedAt = DateTime.fromJSDate(new Date(template.updatedAt)).setZone(
    timeZone,
  );

  return (
    <MobileRowCard
      href={href}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("common.selectRow")}
        />
      }
      title={template.name}
      status={
        <Badge size="sm" variant="secondary">
          {t(`common.labels.channel.${template.type}`)}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {updatedAt.isValid
              ? t("templates.table.mobile.updatedAt", {
                  date: updatedAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction template={template} />
            <MobileRowCardChevronLink href={href} label={template.name} />
          </div>
        </>
      }
    />
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function TemplateMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Template name"
      status={<div className="h-5 w-14 rounded-full border" />}
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Updated Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    />
  );
}
