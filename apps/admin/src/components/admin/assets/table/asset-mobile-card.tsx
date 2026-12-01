"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { Asset } from "@hacado/types/assets";
import { AssetPreview } from "@hacado/ui-admin/asset-preview";
import {
  CustomerName,
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { humanFileSize, isPublicAssetPath } from "@hacado/utils/file";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import { CellAction } from "./cell-action";

export function AssetMobileCard({
  data: asset,
  row,
}: {
  data: Asset;
  row: Row<Asset>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const isPublic = isPublicAssetPath(asset.filename);
  const filename =
    asset.filename?.substring(asset.filename.lastIndexOf("/") + 1) ?? "—";

  const href = `/dashboard/assets/${asset._id}`;

  const uploadedAt = DateTime.fromJSDate(new Date(asset.uploadedAt)).setZone(
    timeZone,
  );

  return (
    <MobileRowCard
      href={href}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("assets.table.actions.selectRow")}
        />
      }
      title={<span className="truncate">{filename}</span>}
      status={
        <Badge size="sm" variant={isPublic ? "secondary" : "outline"}>
          {isPublic
            ? t("assets.table.filters.public")
            : t("assets.table.filters.private")}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {uploadedAt.isValid
              ? t("assets.table.mobile.uploadedAt", {
                  date: uploadedAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction asset={asset} />
            <MobileRowCardChevronLink href={href} label={filename} />
          </div>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-col items-center gap-2 text-center">
          <AssetPreview asset={asset} />
          {asset.description ? (
            <span className="min-w-0 break-words">{asset.description}</span>
          ) : null}
        </div>
        <MobileRowCardDetail label={t("assets.table.columns.fileSize")}>
          {humanFileSize(asset.size)}
        </MobileRowCardDetail>
        {asset.customer ? (
          <MobileRowCardDetail label={t("assets.table.columns.customer")}>
            <Link
              href={`/dashboard/customers/${asset.customer._id}`}
              variant="underline"
              className="truncate"
            >
              <CustomerName customer={asset.customer} />
            </Link>
          </MobileRowCardDetail>
        ) : null}
        {asset.appointment ? (
          <MobileRowCardDetail label={t("assets.table.columns.appointment")}>
            <Link
              href={`/dashboard/appointments/${asset.appointmentId}`}
              variant="underline"
              className="truncate"
            >
              {asset.appointment.service.name}
            </Link>
          </MobileRowCardDetail>
        ) : null}
      </div>
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function AssetMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title={<span className="truncate">filename.jpg</span>}
      status={<div className="h-5 w-14 rounded-full border" />}
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Uploaded Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="size-12 shrink-0 rounded-md bg-muted" />
          <span>Asset description</span>
        </div>
        <MobileRowCardDetail label="File size">1.2 MB</MobileRowCardDetail>
        <MobileRowCardDetail label="Customer">
          Customer name
        </MobileRowCardDetail>
      </div>
    </MobileRowCard>
  );
}
