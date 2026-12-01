"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { GiftCardListModel } from "@hacado/types/booking";
import {
  CustomerName,
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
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

  return (
    <MobileRowCard
      href={`/dashboard/catalog/gift-cards/${giftCard._id}`}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("common.selectRow")}
        />
      }
      title={<code className="font-mono text-base">{giftCard.code}</code>}
      status={
        <div className="flex flex-wrap justify-end gap-1">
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
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {expiresAt?.isValid
              ? t("catalog.giftCards.table.mobile.expiresAt", {
                  date: expiresAt.toLocaleString(DateTime.DATE_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction giftCard={giftCard} />
            <MobileRowCardChevronLink
              href={`/dashboard/catalog/gift-cards/${giftCard._id}`}
              label={giftCard.code}
            />
          </div>
        </>
      }
    >
      <MobileRowCardDetail
        label={t("catalog.giftCards.table.columns.amountLeft")}
      >
        {t("catalog.giftCards.table.mobile.amountLeft", {
          amount: currencyFormat(giftCard.amountLeft),
          total: currencyFormat(giftCard.amount),
        })}
      </MobileRowCardDetail>
      <Link
        href={`/dashboard/customers/${giftCard.customerId}`}
        variant="underline"
        className="truncate"
      >
        <CustomerName customer={giftCard.customer} />
      </Link>
    </MobileRowCard>
  );
}
