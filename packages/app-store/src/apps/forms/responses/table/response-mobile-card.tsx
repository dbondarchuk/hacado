"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { useAuth } from "@hacado/ui-admin/context";
import {
  CustomerName,
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { hasPermission } from "@hacado/utils/permissions";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import React from "react";
import {
  FormsAdminKeys,
  FormsAdminNamespace,
  formsAdminNamespace,
} from "../../translations/types";
import { CellAction } from "./cell-action";
import { ResponsesTableRow } from "./columns";
import { ResponsePreviewDialog } from "./response-preview-dialog";

const PREVIEW_MAX = 160;

function answersPreviewText(answers: ResponsesTableRow["answers"]): string {
  return answers
    .slice(0, 3)
    .map((a) => {
      const v = Array.isArray(a.value)
        ? a.value.join(", ")
        : a.value === null || a.value === undefined
          ? ""
          : String(a.value);

      return `${a.label}: ${v}`;
    })
    .join(" · ");
}

function AnswersPreview({
  answers,
  onViewMore,
}: {
  answers: ResponsesTableRow["answers"];
  onViewMore: () => void;
}) {
  const t = useI18n<FormsAdminNamespace, FormsAdminKeys>(formsAdminNamespace);
  const full = answersPreviewText(answers);

  if (!full) return null;

  const truncated = full.length > PREVIEW_MAX;

  return (
    <div className="mt-1 flex flex-col gap-1 border-t pt-2">
      <p className="text-xs font-medium uppercase tracking-wide">
        {t("responses.table.columns.answersPreview")}
      </p>
      <div className="inline whitespace-pre-wrap text-foreground">
        {truncated ? `${full.slice(0, PREVIEW_MAX)}…` : full}
        {truncated ? (
          <Button
            type="button"
            variant="link-dashed"
            size="sm"
            onClick={onViewMore}
            className="ml-2 h-auto px-0 py-0 text-sm"
            title={t("responses.table.columns.previewTitle")}
          >
            {t("responses.table.mobile.viewMore")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function ResponseMobileCard({
  data: response,
  row,
}: {
  data: ResponsesTableRow;
  row: Row<ResponsesTableRow>;
}) {
  const t = useI18n<FormsAdminNamespace, FormsAdminKeys>(formsAdminNamespace);
  const tUi = useI18n("ui");
  const locale = useLocale();
  const { user } = useAuth();
  const canEdit = hasPermission(user, "page", "update");
  const timeZone = useTimeZone();
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const href = `/dashboard/forms/responses/edit?id=${response._id}`;
  const formLabel = response.formName ?? response.formId;

  const createdAt = DateTime.fromJSDate(new Date(response.createdAt)).setZone(
    timeZone,
  );

  return (
    <>
      <MobileRowCard
        href={canEdit ? href : undefined}
        select={
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={tUi("common.selectRow")}
          />
        }
        title={formLabel}
        footer={
          <>
            <div className="min-w-0 flex-1 text-sm text-muted-foreground">
              {createdAt.isValid
                ? t("responses.table.mobile.createdAt", {
                    date: createdAt.toLocaleString(DateTime.DATETIME_MED, {
                      locale,
                    }),
                  })
                : null}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <CellAction response={response} appId={response.appId} />
              {canEdit ? (
                <MobileRowCardChevronLink href={href} label={formLabel} />
              ) : null}
            </div>
          </>
        }
      >
        <MobileRowCardDetail label={t("responses.table.columns.customer")}>
          {response.customer ? (
            <Link
              href={`/dashboard/customers/${response.customerId}`}
              variant="underline"
              className="truncate"
            >
              <CustomerName customer={response.customer} />
            </Link>
          ) : (
            "-"
          )}
        </MobileRowCardDetail>
        <AnswersPreview
          answers={response.answers}
          onViewMore={() => setPreviewOpen(true)}
        />
      </MobileRowCard>
      <ResponsePreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        response={response}
      />
    </>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function ResponseMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Form name"
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Submitted Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Customer">Customer name</MobileRowCardDetail>
      <div className="mt-1 flex flex-col gap-1 border-t pt-2">
        <p className="text-xs font-medium uppercase tracking-wide">Preview</p>
        <p className="whitespace-pre-wrap text-foreground">
          Name: Jane · Email: jane@example.com
        </p>
      </div>
    </MobileRowCard>
  );
}
