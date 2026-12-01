"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { GiftCardListModel } from "@hacado/types/booking";
import { CustomerName } from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import { CatalogMobileCardLayout } from "../../catalog-mobile-card-layout";
import { CellAction } from "./cell-action";

export function GiftCardMobileCard({
  data: giftCard,
  row,
}: {
  data: GiftCardListModel;
  row: Row<GiftCardListModel>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();

  const now = new Date();
  const isExpired = !!giftCard.expiresAt && giftCard.expiresAt <= now;
  const isNoAmountLeft = giftCard.amountLeft <= 0;
  const isActive =
    giftCard.status === "active" && !isExpired && !isNoAmountLeft;

  const expiresAt = giftCard.expiresAt
    ? DateTime.fromJSDate(new Date(giftCard.expiresAt)).setZone(timeZone)
    : null;

  const expiresLabel = expiresAt?.isValid
    ? t("catalog.giftCards.table.mobile.expiresAt", {
        date: expiresAt.toLocaleString(DateTime.DATE_MED, { locale }),
      })
    : null;

  return (
    <div className="relative overflow-hidden rounded-xl border bg-background">
      <Link
        href={`/dashboard/catalog/gift-cards/${giftCard._id}`}
        variant="none"
        className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
        aria-label={giftCard.code}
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
        title={
          <code className="relative z-10 font-mono text-base">
            {giftCard.code}
          </code>
        }
        status={
          <div className="relative z-10 flex flex-wrap justify-end gap-1">
            <Badge size="sm" variant={isActive ? "default" : "secondary"}>
              {isActive
                ? t("catalog.giftCards.table.statusBadges.active")
                : t("catalog.giftCards.table.statusBadges.inactive")}
            </Badge>
            {isExpired ? (
              <Badge size="sm" variant="destructive">
                {t("catalog.giftCards.table.statusBadges.expired")}
              </Badge>
            ) : null}
            {isNoAmountLeft ? (
              <Badge size="sm" variant="outline">
                {t("catalog.giftCards.table.statusBadges.noAmountLeft")}
              </Badge>
            ) : null}
          </div>
        }
        details={
          <>
            <span className="relative z-10 font-medium text-foreground">
              {t("catalog.giftCards.table.mobile.amountLeft", {
                amount: currencyFormat(giftCard.amountLeft),
                total: currencyFormat(giftCard.amount),
              })}
            </span>
            <Link
              href={`/dashboard/customers/${giftCard.customerId}`}
              variant="underline"
              className="relative z-10 pointer-events-auto truncate"
            >
              <CustomerName customer={giftCard.customer} />
            </Link>
          </>
        }
        meta={
          expiresLabel ? (
            <span className="relative z-10">{expiresLabel}</span>
          ) : undefined
        }
        actions={
          <div className="relative z-10 flex items-center gap-1 pointer-events-auto">
            <CellAction giftCard={giftCard} />
            <ChevronRight className="size-4 text-muted-foreground pointer-events-none" />
          </div>
        }
      />
    </div>
  );
}
