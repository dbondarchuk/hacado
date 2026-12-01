"use client";

import { useI18n } from "@hacado/i18n/client";
import { Discount } from "@hacado/types/booking";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { CellAction } from "./cell-action";

export function DiscountMobileCard({
  data: discount,
  row,
}: {
  data: Discount & { usedCount: number };
  row: Row<Discount & { usedCount: number }>;
}) {
  const t = useI18n("admin");
  const currencyFormat = useCurrencyFormat();
  const codes = discount.codes?.filter(Boolean) ?? [];

  return (
    <MobileRowCard
      href={`/dashboard/catalog/discounts/${discount._id}`}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("common.selectRow")}
        />
      }
      title={discount.name}
      status={
        <Badge size="sm" variant={discount.enabled ? "default" : "secondary"}>
          {discount.enabled
            ? t("common.labels.discountStatus.active")
            : t("common.labels.discountStatus.disabled")}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            <Link
              href={`/dashboard/appointments?discount=${discount._id}`}
              variant="underline"
            >
              {t("catalog.discounts.table.mobile.usedCount", {
                count: discount.usedCount || 0,
              })}
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction discount={discount} />
            <MobileRowCardChevronLink
              href={`/dashboard/catalog/discounts/${discount._id}`}
              label={discount.name}
            />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("catalog.discounts.table.columns.type")}>
        {t(`common.labels.discountType.${discount.type}`)}
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("catalog.discounts.table.columns.value")}>
        {discount.type === "amount"
          ? currencyFormat(discount.value)
          : `${discount.value}%`}
      </MobileRowCardDetail>
      {codes.length > 0 ? (
        <MobileRowCardDetail label={t("catalog.discounts.table.columns.codes")}>
          <span className="truncate font-mono">{codes.join(", ")}</span>
        </MobileRowCardDetail>
      ) : null}
    </MobileRowCard>
  );
}
