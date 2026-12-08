"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { GiftCardPaymentsDialog } from "@hacado/ui-admin-kit/payments";
import {
  CustomerName,
  MobileRowCard,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Spinner } from "@hacado/ui/spinner";
import { DateTime } from "luxon";
import { PurchasedGiftCardListModel } from "../../models";
import { getFileName } from "../../service/utils";
import {
  GiftCardStudioAdminKeys,
  GiftCardStudioAdminNamespace,
  giftCardStudioAdminNamespace,
} from "../../translations/types";
import { CellAction } from "./cell-action";
import { GiftCardDetailDialog } from "./gift-card-detail-dialog";
import { PaymentMethodCell } from "./payment-method-cell";

function AssetStatus({
  purchase,
  kind,
}: {
  purchase: PurchasedGiftCardListModel;
  kind: "gift-card" | "invoice";
}) {
  const t = useI18n<GiftCardStudioAdminNamespace, GiftCardStudioAdminKeys>(
    giftCardStudioAdminNamespace,
  );

  const isAwaitingPayment =
    purchase.paymentMethod === "payment-link" &&
    purchase.paymentStatus === "pending";

  if (isAwaitingPayment) {
    return (
      <span className="text-muted-foreground">
        {t("purchases.table.detail.awaitingPayment")}
      </span>
    );
  }

  const status =
    kind === "gift-card"
      ? purchase.cardGenerationStatus
      : purchase.invoiceGenerationStatus;

  if (status !== "completed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Spinner className="size-3.5" />
        {t("purchases.table.detail.generating")}
      </span>
    );
  }

  const pdfFileName = getFileName(purchase.appId, purchase._id, kind, "pdf");
  const downloadName = kind === "gift-card" ? "gift-card.pdf" : "invoice.pdf";
  const label =
    kind === "gift-card"
      ? t("purchases.table.download.giftCard")
      : t("purchases.table.download.invoice");

  return (
    <Button asChild variant="link-dashed" size="sm" className="h-auto p-0">
      <a
        href={`/files/${pdfFileName}`}
        target="_blank"
        rel="noopener noreferrer"
        download={downloadName}
      >
        {label}
      </a>
    </Button>
  );
}

export function PurchaseMobileCard({
  data: purchase,
}: {
  data: PurchasedGiftCardListModel;
}) {
  const t = useI18n<GiftCardStudioAdminNamespace, GiftCardStudioAdminKeys>(
    giftCardStudioAdminNamespace,
  );

  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();
  const code = purchase.giftCardCode ?? purchase.giftCardId;
  const isActive = purchase.status === "active";

  const createdAt = DateTime.fromJSDate(new Date(purchase.createdAt)).setZone(
    timeZone,
  );

  return (
    <MobileRowCard
      title={
        <GiftCardDetailDialog purchase={purchase}>
          <Button
            variant="link-dashed"
            size="sm"
            className="h-auto max-w-full justify-start rounded-none border-b border-dashed border-current p-0 font-medium text-foreground no-underline"
          >
            <span className="truncate">{code}</span>
          </Button>
        </GiftCardDetailDialog>
      }
      status={
        <Badge size="sm" variant={isActive ? "success" : "secondary"}>
          {isActive
            ? t("purchases.table.status.active")
            : t("purchases.table.status.inactive")}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {createdAt.isValid
              ? t("purchases.table.mobile.createdAt", {
                  date: createdAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <CellAction purchase={purchase} />
        </>
      }
    >
      <MobileRowCardDetail label={t("purchases.table.columns.amountPurchased")}>
        <span className="tabular-nums">
          {currencyFormat(purchase.amountPurchased)}
        </span>
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("purchases.table.columns.customer")}>
        <Link
          href={`/dashboard/customers/${purchase.customerId}`}
          variant="underline"
          className="truncate"
        >
          <CustomerName customer={purchase.customer} />
        </Link>
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("purchases.table.columns.design")}>
        <Link
          href={`/dashboard/gift-card-studio/edit?id=${purchase.designId}`}
          variant="underline"
          className="truncate"
        >
          {purchase.designName}
        </Link>
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("purchases.table.columns.paymentMethod")}>
        <PaymentMethodCell purchase={purchase} />
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("purchases.table.columns.paymentsCount")}>
        <GiftCardPaymentsDialog giftCardId={purchase.giftCardId}>
          <Button variant="link-dashed" size="sm" className="h-auto p-0">
            {purchase.paymentsCount}
          </Button>
        </GiftCardPaymentsDialog>
      </MobileRowCardDetail>
      {(purchase.toName || purchase.toEmail) && (
        <MobileRowCardDetail label={t("purchases.table.columns.toName")}>
          <span className="truncate">
            {purchase.toName ?? purchase.toEmail ?? "-"}
          </span>
        </MobileRowCardDetail>
      )}
      <MobileRowCardDetail label={t("purchases.table.columns.giftCardPdf")}>
        <AssetStatus purchase={purchase} kind="gift-card" />
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("purchases.table.columns.invoicePdf")}>
        <AssetStatus purchase={purchase} kind="invoice" />
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function PurchaseMobileCardSkeleton() {
  return (
    <MobileRowCard
      title="GIFT-1234"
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
      <MobileRowCardDetail label="Amount">$50.00</MobileRowCardDetail>
      <MobileRowCardDetail label="Customer">Jane Doe</MobileRowCardDetail>
      <MobileRowCardDetail label="Design">Holiday</MobileRowCardDetail>
    </MobileRowCard>
  );
}
