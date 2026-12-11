"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import type { AdminKeys } from "@hacado/i18n/keys";
import { PaymentSummary } from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import {
  MobileRowCard,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { canManageSyncedPayments } from "@hacado/utils/permissions";
import { DateTime } from "luxon";
import { getPaymentDescription, getPaymentStatusColor } from "./payment-card";
import {
  getPaymentCellActionFlags,
  PaymentCellAction,
} from "./payment-cell-action";
import { PaymentDetailsDialog } from "./payment-details-dialog";
import { PaymentExternalId } from "./payment-external-id";
import {
  getPaymentMethod,
  getPaymentMethodIcon,
} from "./payment-method-display";
import { PaymentRefundDialog } from "./payment-refund-dialog";

export function PaymentMobileCard({
  data: payment,
  hideAppointment = false,
}: {
  data: PaymentSummary;
  /** Omit the appointment detail row (e.g. when already on that appointment). */
  hideAppointment?: boolean;
}) {
  const t = useI18n("admin");
  const tAll = useI18n();
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();
  const { user } = useAuth();
  const canManageSynced = canManageSyncedPayments(user);

  const rawDate = payment.paidAt ?? payment.createdAt;
  const dateTime = rawDate
    ? DateTime.fromJSDate(new Date(rawDate)).setZone(timeZone)
    : DateTime.invalid("invalid");

  const descriptionKey = getPaymentDescription(payment.description);
  const typeLabel = tAll.has(descriptionKey)
    ? tAll(descriptionKey)
    : payment.description;

  const methodKey = getPaymentMethod(
    payment.method,
    "appName" in payment ? payment.appName : undefined,
  );

  const externalId =
    "externalId" in payment && typeof payment.externalId === "string"
      ? payment.externalId.trim()
      : "";

  const giftCardId =
    "giftCardId" in payment && typeof payment.giftCardId === "string"
      ? payment.giftCardId
      : undefined;

  const giftCardCode =
    payment.method === "gift-card" && "giftCardCode" in payment
      ? payment.giftCardCode?.trim()
      : "";

  const hasAppointment =
    !hideAppointment && !!(payment.serviceName && payment.appointmentId);

  const { onlyRefund, hasActions } = getPaymentCellActionFlags(payment, {
    hideViewAppointment: true,
    canManageSynced,
  });

  const totalFees =
    payment.fees?.reduce((acc, fee) => acc + fee.amount, 0) || 0;

  const totalRefunded =
    payment.refunds?.reduce((acc, refund) => acc + refund.amount, 0) || 0;

  const netAmount = payment.amount - totalFees - totalRefunded;
  const showFees = totalFees > 0;
  const showRefunded = payment.status === "refunded" && totalRefunded > 0;

  const footerTypeLabel = hasAppointment && typeLabel ? typeLabel : null;
  const showFooter = !!footerTypeLabel || onlyRefund || hasActions;

  return (
    <MobileRowCard
      select={
        <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground [&>svg]:size-4">
          {getPaymentMethodIcon(
            payment.method,
            "appName" in payment ? payment.appName : undefined,
          )}
        </span>
      }
      title={
        <PaymentDetailsDialog payment={payment}>
          <Button
            variant="link-dashed"
            size="sm"
            className="h-auto max-w-full justify-start rounded-none border-b border-dashed border-current p-0 font-medium text-foreground no-underline"
          >
            <span className="truncate">
              {dateTime.isValid
                ? dateTime.toLocaleString(DateTime.DATETIME_MED, { locale })
                : "-"}
            </span>
          </Button>
        </PaymentDetailsDialog>
      }
      status={
        <Badge className={getPaymentStatusColor(payment.status)} size="sm">
          {t(`common.labels.paymentStatus.${payment.status}` as AdminKeys)}
        </Badge>
      }
      footer={
        showFooter ? (
          <>
            <div className="min-w-0 flex-1 break-words text-sm text-muted-foreground">
              {footerTypeLabel ? (
                <span className="truncate">{footerTypeLabel}</span>
              ) : null}
            </div>
            {onlyRefund ? (
              <PaymentRefundDialog payment={payment}>
                <Button variant="destructive" size="sm" className="shrink-0">
                  {t("payment.card.refund")}
                </Button>
              </PaymentRefundDialog>
            ) : hasActions ? (
              <PaymentCellAction payment={payment} hideViewAppointment />
            ) : null}
          </>
        ) : undefined
      }
    >
      <MobileRowCardDetail label={t("paymentsList.columns.amount")}>
        <span className="tabular-nums">{currencyFormat(payment.amount)}</span>
      </MobileRowCardDetail>
      {showFees ? (
        <MobileRowCardDetail label={t("payment.card.fees")}>
          <span className="tabular-nums">{currencyFormat(-1 * totalFees)}</span>
        </MobileRowCardDetail>
      ) : null}
      {showRefunded ? (
        <MobileRowCardDetail label={t("payment.card.totalRefunded")}>
          <span className="tabular-nums text-destructive">
            {currencyFormat(-1 * totalRefunded)}
          </span>
        </MobileRowCardDetail>
      ) : null}
      {showFees || showRefunded ? (
        <MobileRowCardDetail label={t("payment.card.netAmount")}>
          <span className="tabular-nums font-medium">
            {currencyFormat(netAmount)}
          </span>
        </MobileRowCardDetail>
      ) : null}
      {payment.customerName ? (
        <MobileRowCardDetail label={t("paymentsList.columns.customer")}>
          {payment.customerId ? (
            <Link
              href={`/dashboard/customers/${payment.customerId}`}
              variant="underline"
              className="truncate"
            >
              {payment.customerName}
            </Link>
          ) : (
            <span className="truncate">{payment.customerName}</span>
          )}
        </MobileRowCardDetail>
      ) : null}
      {hasAppointment ? (
        <MobileRowCardDetail label={t("paymentsList.columns.appointment")}>
          <Link
            href={`/dashboard/appointments/${payment.appointmentId}`}
            variant="underline"
            className="truncate"
          >
            {payment.serviceName}
          </Link>
        </MobileRowCardDetail>
      ) : typeLabel ? (
        <MobileRowCardDetail label={t("paymentsList.columns.type")}>
          {typeLabel}
        </MobileRowCardDetail>
      ) : null}
      <MobileRowCardDetail label={t("paymentsList.columns.method")}>
        {payment.method === "gift-card"
          ? t("payment.methods.giftCard")
          : tAll.has(methodKey)
            ? tAll(methodKey)
            : payment.method}
      </MobileRowCardDetail>
      {giftCardCode && giftCardId ? (
        <MobileRowCardDetail label={t("payment.card.giftCardCode")}>
          <Link
            href={`/dashboard/catalog/gift-cards/${giftCardId}`}
            variant="none"
            className="min-w-0 truncate text-sm font-mono text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-lg"
          >
            {giftCardCode}
          </Link>
        </MobileRowCardDetail>
      ) : null}
      {externalId ? (
        <MobileRowCardDetail label={t("payment.card.transactionId")}>
          <PaymentExternalId value={externalId} />
        </MobileRowCardDetail>
      ) : null}
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function PaymentMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<span className="size-5 shrink-0 rounded-sm bg-muted" />}
      title={
        <span className="border-b border-dashed border-current">
          Mon, Jan 1, 10:00 AM
        </span>
      }
      status={
        <Badge size="sm" className="bg-muted">
          Paid
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Appointment
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Amount">$00.00</MobileRowCardDetail>
      <MobileRowCardDetail label="Fees">-$0.00</MobileRowCardDetail>
      <MobileRowCardDetail label="Total Refunded">-$0.00</MobileRowCardDetail>
      <MobileRowCardDetail label="Net amount">$00.00</MobileRowCardDetail>
      <MobileRowCardDetail label="Customer">Customer name</MobileRowCardDetail>
      <MobileRowCardDetail label="Appointment">
        Service name
      </MobileRowCardDetail>
      <MobileRowCardDetail label="Method">PayPal</MobileRowCardDetail>
      <MobileRowCardDetail label="Transaction ID">
        <PaymentExternalId value="txn_123" />
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
