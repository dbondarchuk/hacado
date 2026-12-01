"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import type { AdminKeys } from "@hacado/i18n/keys";
import { PaymentSummary } from "@hacado/types/booking";
import {
  getPaymentDescription,
  getPaymentMethod,
  getPaymentStatusColor,
  PaymentDetailsDialog,
  PaymentExternalId,
} from "@hacado/ui-admin-kit/payments";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import type { ReactNode } from "react";
import { CellAction } from "./cell-action";

export function PaymentMobileCardLayout({
  dateTime,
  status,
  title,
  subtitle,
  detail,
  amount,
  meta,
  actions,
}: {
  dateTime: ReactNode;
  status: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  detail?: ReactNode;
  amount: ReactNode;
  meta: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 break-words text-sm text-muted-foreground">
          {dateTime}
        </div>
        {status}
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold">{title}</div>
          <div className="mt-0.5 truncate text-sm text-muted-foreground">
            {subtitle}
          </div>
          {detail ? (
            <div className="mt-0.5 truncate text-sm text-muted-foreground">
              {detail}
            </div>
          ) : null}
        </div>
        <div className="shrink-0 text-base font-semibold tabular-nums">
          {amount}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <div className="min-w-0 flex-1 break-words text-sm text-muted-foreground">
          {meta}
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

export function PaymentMobileCard({
  data: payment,
}: {
  data: PaymentSummary;
  row: Row<PaymentSummary>;
}) {
  const t = useI18n("admin");
  const tAll = useI18n();
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();

  const rawDate = payment.paidAt ?? payment.createdAt;
  let dateTime = rawDate
    ? DateTime.fromJSDate(new Date(rawDate)).setZone(timeZone)
    : DateTime.invalid("invalid");

  if (!dateTime.isValid) {
    dateTime = DateTime.invalid("invalid");
  }

  const dateLabel = dateTime.isValid
    ? dateTime.toLocaleString(DateTime.DATE_MED, { locale })
    : "-";

  const timeLabel = dateTime.isValid
    ? dateTime.toLocaleString(DateTime.TIME_SIMPLE, { locale })
    : "";

  const descriptionKey = getPaymentDescription(payment.description);
  const typeLabel = tAll.has(descriptionKey)
    ? tAll(descriptionKey)
    : payment.description;

  const methodKey = getPaymentMethod(
    payment.method,
    "appName" in payment ? payment.appName : undefined,
  );

  const methodLabel =
    payment.method === "gift-card"
      ? t("payment.methods.giftCard")
      : tAll.has(methodKey)
        ? tAll(methodKey)
        : payment.method;

  const dateTimeLabel =
    dateTime.isValid && timeLabel
      ? t.rich("paymentsList.table.mobile.dateTime", {
          date: dateLabel,
          time: timeLabel,
          strong: (chunks: ReactNode) => (
            <span className="font-semibold text-foreground">{chunks}</span>
          ),
        })
      : dateLabel;

  const externalId =
    "externalId" in payment && typeof payment.externalId === "string"
      ? payment.externalId.trim()
      : "";

  const giftCardCode =
    payment.method === "gift-card" ? payment.giftCardCode?.trim() : "";

  let methodDetail: ReactNode = methodLabel;

  if (payment.method === "gift-card" && giftCardCode) {
    methodDetail = (
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <span className="shrink-0">{methodLabel}</span>
        <Link
          href={`/dashboard/catalog/gift-cards/${payment.giftCardId}`}
          variant="none"
          className="min-w-0 truncate text-sm font-mono text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-lg"
        >
          {giftCardCode}
        </Link>
      </span>
    );
  } else if (externalId) {
    methodDetail = (
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <span className="shrink-0">{methodLabel}</span>
        <PaymentExternalId value={externalId} />
      </span>
    );
  }

  const hasAppointment = !!(payment.serviceName && payment.appointmentId);

  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <PaymentMobileCardLayout
        dateTime={
          <PaymentDetailsDialog payment={payment}>
            <Button
              variant="link-dashed"
              size="sm"
              className="h-auto p-0 font-normal text-muted-foreground"
            >
              {dateTimeLabel}
            </Button>
          </PaymentDetailsDialog>
        }
        status={
          <Badge className={getPaymentStatusColor(payment.status)} size="sm">
            {t(`common.labels.paymentStatus.${payment.status}` as AdminKeys)}
          </Badge>
        }
        title={
          payment.customerName && payment.customerId ? (
            <Link
              href={`/dashboard/customers/${payment.customerId}`}
              variant="underline"
              className="text-foreground"
            >
              {payment.customerName}
            </Link>
          ) : (
            (payment.customerName ?? "—")
          )
        }
        subtitle={
          hasAppointment ? (
            <Link
              href={`/dashboard/appointments/${payment.appointmentId}`}
              variant="underline"
            >
              {payment.serviceName}
            </Link>
          ) : (
            (typeLabel ?? "—")
          )
        }
        detail={methodDetail}
        amount={
          <PaymentDetailsDialog payment={payment}>
            <Button
              variant="link-dashed"
              size="sm"
              className="h-auto p-0 text-base font-semibold tabular-nums text-foreground"
            >
              {currencyFormat(payment.amount)}
            </Button>
          </PaymentDetailsDialog>
        }
        meta={
          hasAppointment && typeLabel ? (
            <span className="truncate">{typeLabel}</span>
          ) : null
        }
        actions={<CellAction payment={payment} />}
      />
    </div>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function PaymentMobileCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <PaymentMobileCardLayout
        dateTime={
          <>
            <span>Mon, Jan 1</span>{" "}
            <span className="font-semibold text-foreground">10:00 AM</span>
          </>
        }
        status={
          <Badge size="sm" className="bg-muted">
            Paid
          </Badge>
        }
        title="Customer name"
        subtitle="Service name"
        detail={
          <span className="inline-flex items-center gap-1.5">
            <span>PayPal</span>
            <PaymentExternalId value="txn_123" />
          </span>
        }
        amount="$00.00"
        meta={<span className="truncate">Appointment</span>}
        actions={<div className="size-8 rounded-md border" />}
      />
    </div>
  );
}
