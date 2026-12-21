"use client";

import { paymentsApi } from "@hacado/api-sdk/admin/payments";
import { AllKeys, useI18n, useLocale } from "@hacado/i18n/client";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import {
  InStorePaymentUpdateModel,
  Payment,
  PaymentStatus,
  PaymentSummary,
} from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { toastPromise } from "@hacado/ui/sonner";
import {
  TooltipResponsive,
  TooltipResponsiveContent,
  TooltipResponsiveTrigger,
} from "@hacado/ui/tooltip-responsive";
import {
  canManageSyncedPayments,
  hasPermission,
} from "@hacado/utils/permissions";
import {
  Ban,
  Check,
  CheckCircle,
  Clock,
  Copy,
  Pencil,
  QrCode,
  Send,
  XCircle,
} from "lucide-react";
import { DateTime } from "luxon";
import { useRouter } from "next/navigation";
import React, { useCallback, useState } from "react";
import { AddUpdatePaymentDialog } from "./add-update-payment-dialog";
import { ManageSyncedPaymentDialog } from "./manage-synced-payment-dialog";
import { PaymentDeleteConfirmationModal } from "./payment-delete-confirmation-modal";
import { PaymentExternalId } from "./payment-external-id";
import { PaymentLinkQrCodeDialog } from "./payment-link-qr-code-dialog";
import {
  getPaymentMethod,
  getPaymentMethodIcon,
} from "./payment-method-display";
import { canRefundPayment, PaymentRefundDialog } from "./payment-refund-dialog";
import { ResendPaymentLinkDialog } from "./resend-payment-link-dialog";

export {
  getPaymentMethod,
  getPaymentMethodIcon,
} from "./payment-method-display";

export type PaymentCardProps = {
  payment: Payment | PaymentSummary;
  className?: string;
  /** Extra controls rendered after the status badge (e.g. dialog close). */
  headerEnd?: React.ReactNode;
  onDelete?: (payment: Payment) => void;
  onRefund?: (payment: Payment) => void;
};

export const getPaymentStatusIcon = (status: PaymentStatus) => {
  switch (status) {
    case "paid":
      return <CheckCircle className="size-4 text-green-600" />;
    case "pending":
      return <Clock className="size-4 text-yellow-600" />;
    case "cancelled":
      return <Ban className="size-4 text-gray-600" />;
    default:
      return <Clock className="size-4 text-gray-600" />;
  }
};

export const getPaymentStatusColor = (status: PaymentStatus) => {
  switch (status) {
    case "paid":
      return "bg-green-100 hover:bg-green-300 text-green-800 hover:text-green-900 border-green-200 hover:border-green-400 ";
    case "pending":
      return "bg-yellow-100 hover:bg-yellow-300 text-yellow-800 hover:text-yellow-900 border-yellow-200 hover:border-yellow-400 ";
    case "cancelled":
      return "bg-gray-100 hover:bg-gray-300 text-gray-800 hover:text-gray-900 border-gray-200 hover:border-gray-400 ";
    case "refunded":
      return "bg-red-100 hover:bg-red-300 text-red-800 hover:text-red-900 border-red-200 hover:border-red-400 ";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200";
  }
};

export const getPaymentDescription = (description: string): AllKeys => {
  switch (description) {
    case "full_payment":
      return "admin.payment.descriptions.fullPayment" satisfies BaseAllKeys;

    case "deposit":
      return "admin.payment.descriptions.deposit" satisfies BaseAllKeys;

    case "rescheduleFee":
      return "admin.payment.descriptions.rescheduleFee" satisfies BaseAllKeys;

    case "cancellationFee":
      return "admin.payment.descriptions.cancellationFee" satisfies BaseAllKeys;

    case "giftCard":
    case "descriptions.giftCard":
      return "admin.payment.descriptions.giftCard" satisfies BaseAllKeys;

    case "syncedPayment":
      return "admin.payment.descriptions.syncedPayment" satisfies BaseAllKeys;

    case "syncedTip":
      return "admin.payment.descriptions.syncedTip" satisfies BaseAllKeys;

    default:
      return description as AllKeys;
  }
};

const toDateTime = (value: Date | string | undefined, timeZone: string) => {
  if (!value) {
    return undefined;
  }

  const dateTime =
    typeof value === "string"
      ? DateTime.fromISO(value)
      : DateTime.fromJSDate(value);

  return dateTime.setZone(timeZone);
};

export const PaymentCard: React.FC<PaymentCardProps> = ({
  payment,
  className,
  headerEnd,
  onDelete,
  onRefund,
}) => {
  const {
    _id,
    amount,
    paidAt,
    description,
    status,
    method,
    type,
    refunds,
    fees,
    ...rest
  } = payment;

  const router = useRouter();
  const t = useI18n();
  const tAdmin = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();
  const { user } = useAuth();
  const canManageSynced = canManageSyncedPayments(user);
  const [linkActionLoading, setLinkActionLoading] = useState(false);

  const createdAt =
    "createdAt" in rest
      ? (rest.createdAt as Date | string | undefined)
      : undefined;

  const dateTime = toDateTime(paidAt ?? createdAt, timeZone);
  const dateTimeValid = !!dateTime?.isValid;
  const refundedDateTime = refunds?.[0]?.refundedAt
    ? toDateTime(refunds[0].refundedAt, timeZone)
    : undefined;

  const totalRefunded =
    refunds?.reduce((acc, refund) => acc + refund.amount, 0) || 0;

  const syncedExternalId =
    method === "in-person-card" &&
    "source" in rest &&
    rest.source === "synced" &&
    rest.externalId
      ? rest.externalId
      : undefined;

  const isPendingPaymentLink =
    method === "payment-link" && status === "pending";

  const canEditInStore =
    (!!payment.appointmentId || hasPermission(user, "customer", "update")) &&
    method !== "online" &&
    method !== "gift-card" &&
    method !== "payment-link" &&
    (!("disableUpdate" in rest) || !rest.disableUpdate);

  const onRefundSuccess = useCallback(
    (updatedPayment: Payment) => {
      Object.assign(payment, updatedPayment);
      onRefund?.(updatedPayment);
    },
    [payment, onRefund],
  );

  const onUpdate = useCallback(
    (updatedPayment: Payment) => {
      Object.assign(payment, updatedPayment);
      router.refresh();
    },
    [payment, router],
  );

  const onCopyLink = async () => {
    try {
      setLinkActionLoading(true);
      await toastPromise(
        (async () => {
          const { url } = await paymentsApi.getPaymentLinkUrl(_id);
          await navigator.clipboard.writeText(url);
        })(),
        {
          success: tAdmin("payment.card.linkCopied"),
          error: tAdmin("common.toasts.error"),
        },
      );
    } catch (error) {
      console.error(error);
    } finally {
      setLinkActionLoading(false);
    }
  };

  const onCancelLink = async () => {
    try {
      setLinkActionLoading(true);
      const updated = await toastPromise(paymentsApi.cancelPaymentLink(_id), {
        success: tAdmin("common.toasts.saved"),
        error: tAdmin("common.toasts.error"),
      });

      onUpdate(updated);
    } catch (error) {
      console.error(error);
    } finally {
      setLinkActionLoading(false);
    }
  };

  return (
    <div
      className={cn(
        "w-full flex flex-col rounded-lg bg-background overflow-hidden",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
        <div className="flex min-w-0 items-center gap-3">
          {getPaymentMethodIcon(
            method,
            "appName" in rest ? rest.appName : undefined,
          )}
          <div className="min-w-0">
            <p className="text-base font-medium text-foreground">
              {t(
                getPaymentMethod(
                  method,
                  "appName" in rest ? rest.appName : undefined,
                ),
              )}
            </p>
            <p className="text-sm text-muted-foreground">
              {t(`admin.common.labels.paymentMethod.${payment.method}`)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge className={getPaymentStatusColor(status)}>
            {t(`admin.common.labels.paymentStatus.${status}`)}
          </Badge>
          {headerEnd}
        </div>
      </div>

      {/* Amount + fields */}
      <div className="px-5 py-4 border-b border-border">
        <div className="flex justify-between items-baseline mb-4">
          <p className="text-sm text-muted-foreground uppercase tracking-wide">
            {t("admin.payment.card.amount")}
          </p>
          <p className="text-2xl font-medium text-foreground">
            {currencyFormat(amount)}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          {"tipAmount" in payment &&
            typeof payment.tipAmount === "number" &&
            payment.tipAmount > 0 && (
              <>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">
                    {t("admin.payment.card.paymentAmount")}
                  </span>
                  <span className="text-sm font-medium text-foreground/60">
                    {currencyFormat(
                      Math.round((amount - payment.tipAmount) * 100) / 100,
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">
                    {t("admin.payment.card.tip")}
                  </span>
                  <span className="text-sm font-medium text-foreground/60">
                    {currencyFormat(payment.tipAmount)}
                  </span>
                </div>
              </>
            )}
          {"customerName" in rest && !!rest.customerId && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">
                {t("admin.payment.card.customer")}
              </span>
              <span className="text-sm font-medium text-foreground">
                <Link
                  href={`/dashboard/customers/${rest.customerId}`}
                  variant="underline"
                >
                  {rest.customerName}
                </Link>
              </span>
            </div>
          )}
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">
              {t("admin.payment.card.type")}
            </span>
            <span className="text-sm font-medium text-foreground/60">
              {t(`admin.payment.types.${type}`)}
            </span>
          </div>
          {fees && fees.length > 0 && (
            <>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">
                  {t("admin.payment.card.fees")}
                </span>
              </div>
              {fees.map((fee, index) => (
                <div
                  className="flex justify-between items-center pl-4"
                  key={fee.type + index + fee.amount}
                >
                  <span className="text-sm text-muted-foreground">
                    {t(`admin.payment.feeTypes.${fee.type}`)}
                  </span>
                  <span className="text-sm font-medium text-foreground/60">
                    {currencyFormat(-1 * fee.amount)}
                  </span>
                </div>
              ))}
            </>
          )}
          {"externalId" in rest && !!rest.externalId && (
            <div className="flex justify-between items-center gap-3">
              <span className="text-sm text-muted-foreground">
                {t("admin.payment.card.transactionId")}
              </span>
              <PaymentExternalId value={rest.externalId} />
            </div>
          )}
          {"giftCardCode" in rest && !!rest.giftCardId && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">
                {t("admin.payment.card.giftCardCode")}
              </span>
              <Link
                href={`/dashboard/catalog/gift-cards/${rest.giftCardId}`}
                variant="none"
                className="text-sm font-mono text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-lg"
              >
                {rest.giftCardCode}
              </Link>
            </div>
          )}
          {"serviceName" in rest && !!rest.appointmentId && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">
                {t("admin.payment.card.appointment")}
              </span>
              <span className="text-sm font-medium text-foreground">
                <Link
                  href={`/dashboard/appointments/${rest.appointmentId}`}
                  variant="underline"
                >
                  {rest.serviceName}
                </Link>
              </span>
            </div>
          )}
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">
              {t(
                paidAt
                  ? "admin.payment.card.timePaid"
                  : "admin.payment.card.timeCreated",
              )}
            </span>
            {dateTimeValid && dateTime ? (
              <TooltipResponsive>
                <TooltipResponsiveTrigger>
                  <span className="text-sm text-foreground/60 underline decoration-dashed cursor-help">
                    {dateTime.setLocale(locale).toRelative()}
                  </span>
                </TooltipResponsiveTrigger>
                <TooltipResponsiveContent>
                  {dateTime.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  })}
                </TooltipResponsiveContent>
              </TooltipResponsive>
            ) : (
              <span className="text-sm text-foreground/60">-</span>
            )}
          </div>
          {description && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">
                {t("admin.payment.card.description")}
              </span>
              <span className="text-sm text-foreground/60">
                {t.has(getPaymentDescription(description))
                  ? t(getPaymentDescription(description))
                  : description}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Refund details - only shown when refunded */}
      {status === "refunded" && (
        <div className="px-5 py-4 border-b border-border bg-red-50">
          <h4 className="font-semibold mb-3 text-destructive">
            {t("admin.payment.card.refundDetails")}
          </h4>
          <div className="flex flex-col gap-2">
            {refundedDateTime?.isValid && (
              <div className="flex justify-between items-center">
                <span className="text-sm text-destructive/80">
                  {t("admin.payment.card.timeRefunded")}
                </span>
                <TooltipResponsive>
                  <TooltipResponsiveTrigger>
                    <span className="text-sm text-destructive underline decoration-dashed cursor-help">
                      {refundedDateTime.setLocale(locale).toRelative()}
                    </span>
                  </TooltipResponsiveTrigger>
                  <TooltipResponsiveContent>
                    {refundedDateTime.toLocaleString(DateTime.DATETIME_MED, {
                      locale,
                    })}
                  </TooltipResponsiveContent>
                </TooltipResponsive>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="text-sm text-destructive/80">
                {t("admin.payment.card.refunded")}
              </span>
              <TooltipResponsive>
                <TooltipResponsiveTrigger>
                  <span className="text-sm text-destructive underline decoration-dashed cursor-help">
                    {currencyFormat(-1 * totalRefunded)}
                  </span>
                </TooltipResponsiveTrigger>
                <TooltipResponsiveContent>
                  {refunds?.map((refund) => (
                    <div
                      key={refund.refundedAt?.toISOString()}
                      className="flex flex-row gap-2"
                    >
                      <span>
                        {DateTime.fromJSDate(refund.refundedAt)
                          .setZone(timeZone)
                          .toLocaleString(DateTime.DATETIME_MED, {
                            locale,
                          })}
                      </span>
                      <span>{currencyFormat(-1 * refund.amount)}</span>
                    </div>
                  ))}
                </TooltipResponsiveContent>
              </TooltipResponsive>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-destructive/80">
                {t("admin.payment.card.amountLeft")}
              </span>
              <span className="text-sm font-medium text-destructive">
                {currencyFormat(amount - totalRefunded)}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1" />

      {/* Net amount */}
      <div className="flex justify-between items-center px-5 py-3.5 bg-muted/30 dark:bg-muted/80 border-b border-border">
        <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          {t("admin.payment.card.netAmount")}
        </p>
        <p className="text-lg font-medium text-foreground">
          {currencyFormat(
            amount -
              (fees?.reduce((acc, fee) => acc + fee.amount, 0) || 0) -
              totalRefunded,
          )}
        </p>
      </div>

      {/* Action */}
      <div className="px-5 py-4">
        {isPendingPaymentLink && (
          <div className="flex flex-col gap-2 w-full">
            <PaymentLinkQrCodeDialog paymentId={_id}>
              <Button
                variant="secondary"
                size="md"
                className="w-full"
                disabled={linkActionLoading}
              >
                <QrCode /> {tAdmin("payment.card.showQrCode")}
              </Button>
            </PaymentLinkQrCodeDialog>
            <Button
              variant="secondary"
              size="md"
              className="w-full"
              disabled={linkActionLoading}
              onClick={onCopyLink}
            >
              <Copy /> {tAdmin("payment.card.copyLink")}
            </Button>
            <ResendPaymentLinkDialog payment={payment} onSuccess={onUpdate}>
              {(sendLabel) => (
                <Button
                  variant="secondary"
                  size="md"
                  className="w-full"
                  disabled={linkActionLoading}
                >
                  <Send /> {sendLabel}
                </Button>
              )}
            </ResendPaymentLinkDialog>
            <Button
              variant="destructive"
              size="md"
              className="w-full"
              disabled={linkActionLoading}
              onClick={onCancelLink}
            >
              <XCircle /> {tAdmin("payment.card.cancelLink")}
            </Button>
          </div>
        )}

        {onRefund && canRefundPayment(payment) && (
          <PaymentRefundDialog payment={payment} onSuccess={onRefundSuccess}>
            <Button variant="destructive" size="md" className="w-full">
              {t("admin.payment.card.refund")}
            </Button>
          </PaymentRefundDialog>
        )}

        {onDelete && canEditInStore && (
          <div className="mt-4 flex flex-row gap-2 w-full">
            <AddUpdatePaymentDialog
              paymentId={payment._id}
              payment={payment as InStorePaymentUpdateModel}
              onSuccess={onUpdate}
            >
              <Button variant="primary" className="w-full">
                <Pencil /> {t("admin.payment.card.update")}
              </Button>
            </AddUpdatePaymentDialog>

            <PaymentDeleteConfirmationModal
              payment={payment}
              onDelete={onDelete}
            />
          </div>
        )}

        {canManageSynced && syncedExternalId && status === "paid" && (
          <div className="mt-4 w-full">
            <ManageSyncedPaymentDialog
              externalId={syncedExternalId}
              onUpdated={() => router.refresh()}
            >
              <Button variant="primary" className="w-full">
                <Pencil /> {t("admin.payment.card.manageSyncedPayment")}
              </Button>
            </ManageSyncedPaymentDialog>
          </div>
        )}

        {status === "refunded" && totalRefunded >= amount && (
          <div className="mt-4">
            <Button
              variant="ghost-destructive"
              size="md"
              className="w-full"
              disabled
            >
              <Check /> {t("admin.payment.card.refunded")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
