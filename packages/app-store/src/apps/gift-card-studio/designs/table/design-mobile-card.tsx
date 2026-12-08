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
import { DateTime } from "luxon";
import {
  GiftCardStudioAdminKeys,
  GiftCardStudioAdminNamespace,
  giftCardStudioAdminNamespace,
} from "../../translations/types";
import { CellAction } from "./cell-action";
import { DesignsTableRow } from "./columns";

export function DesignMobileCard({
  data: design,
  row,
}: {
  data: DesignsTableRow;
  row: Row<DesignsTableRow>;
}) {
  const t = useI18n<GiftCardStudioAdminNamespace, GiftCardStudioAdminKeys>(
    giftCardStudioAdminNamespace,
  );

  const tUi = useI18n("ui");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const href = `/dashboard/gift-card-studio/edit?id=${design._id}`;
  const purchasesHref = `/dashboard/gift-card-studio/purchases?designId=${design._id}`;
  const isArchived = design.isArchived ?? false;

  const createdAt = DateTime.fromJSDate(new Date(design.createdAt)).setZone(
    timeZone,
  );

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
      title={design.name}
      status={
        <Badge size="sm" variant={isArchived ? "secondary" : "success"}>
          {isArchived
            ? t("designs.table.status.archived")
            : t("designs.table.status.active")}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {createdAt.isValid
              ? t("designs.table.mobile.createdAt", {
                  date: createdAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction design={design} appId={design.appId} />
            <MobileRowCardChevronLink href={href} label={design.name} />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("designs.table.columns.purchasesCount")}>
        <Link href={purchasesHref} variant="underline">
          {design.purchasesCount ?? 0}
        </Link>
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function DesignMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Design name"
      status={<div className="h-5 w-16 rounded-full border" />}
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Created Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Purchases">3</MobileRowCardDetail>
    </MobileRowCard>
  );
}
