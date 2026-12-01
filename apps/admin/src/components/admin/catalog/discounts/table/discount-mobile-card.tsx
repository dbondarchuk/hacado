"use client";

import { useI18n } from "@hacado/i18n/client";
import { Discount } from "@hacado/types/booking";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { CatalogMobileCardLayout } from "../../catalog-mobile-card-layout";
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
  const valueLabel =
    discount.type === "amount"
      ? currencyFormat(discount.value)
      : `${discount.value}%`;

  const codes = discount.codes?.filter(Boolean) ?? [];

  return (
    <div className="relative overflow-hidden rounded-xl border bg-background">
      <Link
        href={`/dashboard/catalog/discounts/${discount._id}`}
        variant="none"
        className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
        aria-label={discount.name}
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
        title={<span className="relative z-10">{discount.name}</span>}
        status={
          <Badge
            size="sm"
            variant={discount.enabled ? "default" : "secondary"}
            className="relative z-10"
          >
            {discount.enabled
              ? t("common.labels.discountStatus.active")
              : t("common.labels.discountStatus.disabled")}
          </Badge>
        }
        details={
          <>
            <span className="relative z-10 font-medium text-foreground">
              {t(`common.labels.discountType.${discount.type}`)} · {valueLabel}
            </span>
            {codes.length > 0 ? (
              <span className="relative z-10 truncate font-mono">
                {codes.join(", ")}
              </span>
            ) : null}
          </>
        }
        meta={
          <Link
            href={`/dashboard/appointments?discount=${discount._id}`}
            variant="underline"
            className="relative z-10 pointer-events-auto"
          >
            {t("catalog.discounts.table.mobile.usedCount", {
              count: discount.usedCount || 0,
            })}
          </Link>
        }
        actions={
          <div className="relative z-10 flex items-center gap-1 pointer-events-auto">
            <CellAction discount={discount} />
            <ChevronRight className="size-4 text-muted-foreground pointer-events-none" />
          </div>
        }
      />
    </div>
  );
}
