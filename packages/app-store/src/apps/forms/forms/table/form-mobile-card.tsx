"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { Lock } from "lucide-react";
import { DateTime } from "luxon";
import {
  FormsAdminKeys,
  FormsAdminNamespace,
  formsAdminNamespace,
} from "../../translations/types";
import { CellAction } from "./cell-action";
import { FormsTableRow } from "./columns";

export function FormMobileCard({
  data: form,
  row,
}: {
  data: FormsTableRow;
  row: Row<FormsTableRow>;
}) {
  const t = useI18n<FormsAdminNamespace, FormsAdminKeys>(formsAdminNamespace);
  const tUi = useI18n("ui");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const href = `/dashboard/forms/edit?id=${form._id}`;
  const responsesHref = `/dashboard/forms/responses?formId=${form._id}`;

  const createdAt = DateTime.fromJSDate(new Date(form.createdAt)).setZone(
    timeZone,
  );

  const lastResponse = form.lastResponse
    ? DateTime.fromJSDate(new Date(form.lastResponse)).setZone(timeZone)
    : null;

  return (
    <MobileRowCard
      href={href}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={tUi("common.selectRow")}
        />
      }
      title={
        form.isArchived ? (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Lock className="size-3.5 shrink-0" />
            <span className="truncate">{form.name}</span>
          </span>
        ) : (
          form.name
        )
      }
      status={
        form.isArchived ? (
          <Badge size="sm" variant="secondary">
            {t("forms.table.filters.archived")}
          </Badge>
        ) : undefined
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {createdAt.isValid
              ? t("forms.table.mobile.createdAt", {
                  date: createdAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction form={form} appId={form.appId} />
            <MobileRowCardChevronLink href={href} label={form.name} />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("forms.table.columns.responsesCount")}>
        <Link href={responsesHref} variant="underline">
          {form.responsesCount || 0}
        </Link>
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("forms.table.columns.lastResponse")}>
        {lastResponse?.isValid ? (
          <Link href={responsesHref} variant="underline">
            {lastResponse.toLocaleString(DateTime.DATETIME_MED, { locale })}
          </Link>
        ) : (
          t("forms.table.columns.noResponses")
        )}
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function FormMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Form name"
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Created Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Responses">3</MobileRowCardDetail>
      <MobileRowCardDetail label="Last Response">
        Jan 1, 2026, 10:00 AM
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
