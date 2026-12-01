"use client";

import { AvailableApps } from "@hacado/app-store";
import { useI18n, useLocale } from "@hacado/i18n/client";
import type { AdminKeys } from "@hacado/i18n/keys";
import {
  HydratedSyncedPayment,
  SyncedPaymentStatus,
} from "@hacado/types/booking";
import {
  CustomerName,
  MobileRowCard,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { AutoSkeleton } from "@hacado/ui/auto-skeleton";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Link } from "@hacado/ui/link";
import {
  ArrowLeftRight,
  Check,
  CreditCard,
  EyeOffIcon,
  FilePlus,
  FileX,
  MoreHorizontal,
  Pencil,
  Unlink,
  X,
} from "lucide-react";
import { DateTime } from "luxon";

const STATUS_BADGE_CLASS: Record<SyncedPaymentStatus, string> = {
  matched:
    "bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  unmatched: "bg-muted text-muted-foreground border border-border",
  confirmed:
    "bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  rejected:
    "bg-red-100 text-red-800 border border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800",
  ignored: "bg-muted text-muted-foreground border border-border",
};

export type SyncedPaymentCardProps = {
  payment: HydratedSyncedPayment;
  disabled?: boolean;
  onConfirm?: () => void;
  onReject?: () => void;
  onIgnore?: () => void;
  onAssignSuggestion?: (appointmentId: string) => void;
  onAssignOther?: () => void;
  onEditAmounts?: () => void;
  onRecord?: () => void;
  onUnassign?: () => void;
  onUnrecord?: () => void;
};

export const SyncedPaymentCard = ({
  payment,
  disabled = false,
  onConfirm,
  onReject,
  onIgnore,
  onAssignSuggestion,
  onAssignOther,
  onEditAmounts,
  onRecord,
  onUnassign,
  onUnrecord,
}: SyncedPaymentCardProps) => {
  const t = useI18n("admin");
  const tAll = useI18n();
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();

  const app = AvailableApps[payment.appName];
  const providerLabel = app?.displayName
    ? tAll.has(app.displayName)
      ? tAll(app.displayName)
      : app.displayName
    : payment.appName.charAt(0).toUpperCase() + payment.appName.slice(1);

  const ProviderLogo = app?.Logo ?? CreditCard;

  const paymentAmount =
    payment.paymentAmount ?? payment.amount - (payment.inferredTip ?? 0);

  const tip = payment.inferredTip ?? 0;
  const showBreakdown =
    payment.appointmentId != null || payment.paymentAmount != null || tip > 0;

  const otherSuggestions = (payment.suggestions || []).filter(
    (suggestion) => suggestion.appointmentId !== payment.appointmentId,
  );

  const customer = payment.customer ?? payment.appointment?.customer;

  const formatDateTime = (value: Date | string) =>
    DateTime.fromJSDate(new Date(value), { zone: timeZone }).toLocaleString(
      DateTime.DATETIME_MED,
      { locale },
    );

  const formatAppointmentTime = (value: Date | string) =>
    DateTime.fromJSDate(new Date(value), { zone: timeZone }).toLocaleString(
      { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
      { locale },
    );

  const showConfirm =
    !!onConfirm && !!payment.appointmentId && payment.status === "matched";

  const showAssignPrimary =
    !!onAssignOther &&
    !payment.appointmentId &&
    payment.status !== "rejected" &&
    payment.status !== "confirmed";

  const showRecord =
    !!onRecord &&
    !payment.appointmentId &&
    payment.status !== "rejected" &&
    payment.status !== "ignored" &&
    payment.status !== "confirmed";

  const showEdit =
    !!onEditAmounts && !!payment.appointmentId && payment.status !== "rejected";

  const showReject =
    !!onReject && !!payment.appointmentId && payment.status !== "rejected";

  const showReassign =
    !!onAssignOther && !!payment.appointmentId && payment.status !== "rejected";

  const showUnassign =
    !!onUnassign &&
    !!payment.appointmentId &&
    payment.status !== "rejected" &&
    payment.status !== "ignored";

  const showUnrecord =
    !!onUnrecord &&
    !payment.appointmentId &&
    !!payment.customerId &&
    payment.status === "confirmed";

  const showIgnore =
    payment.status !== "ignored" && payment.status !== "rejected" && !!onIgnore;

  const showSuggestions =
    !!onAssignSuggestion && otherSuggestions.length > 0 && !showUnrecord;

  const showOverflow =
    showReject ||
    showIgnore ||
    showReassign ||
    showUnassign ||
    showUnrecord ||
    showRecord;

  const showFooter =
    showConfirm || showAssignPrimary || showEdit || showOverflow;

  return (
    <MobileRowCard
      select={
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-background text-muted-foreground"
          title={providerLabel}
        >
          <ProviderLogo className="size-4" />
        </span>
      }
      title={<span className="truncate">{providerLabel}</span>}
      status={
        <Badge
          size="sm"
          className={cn("border", STATUS_BADGE_CLASS[payment.status])}
        >
          {t(`syncedPayments.status.${payment.status}` as AdminKeys)}
        </Badge>
      }
      footer={
        showFooter ? (
          <>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {showConfirm ? (
                <Button size="sm" disabled={disabled} onClick={onConfirm}>
                  <Check />
                  {t("syncedPayments.actions.confirm")}
                </Button>
              ) : null}
              {showAssignPrimary ? (
                <Button size="sm" disabled={disabled} onClick={onAssignOther}>
                  <ArrowLeftRight />
                  {t("syncedPayments.actions.assignOther")}
                </Button>
              ) : null}
              {showEdit ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={onEditAmounts}
                >
                  <Pencil />
                  {t("syncedPayments.actions.editAmounts")}
                </Button>
              ) : null}
            </div>
            {showOverflow ? (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0"
                    disabled={disabled}
                    aria-label={t("common.openMenu")}
                  >
                    <MoreHorizontal className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>
                    {t("syncedPayments.actions.more")}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {showRecord ? (
                    <DropdownMenuItem disabled={disabled} onClick={onRecord}>
                      <FilePlus className="size-3.5" />
                      {t("syncedPayments.actions.record")}
                    </DropdownMenuItem>
                  ) : null}
                  {showReassign ? (
                    <DropdownMenuItem
                      disabled={disabled}
                      onClick={onAssignOther}
                    >
                      <ArrowLeftRight className="size-3.5" />
                      {t("syncedPayments.actions.reassignOther")}
                    </DropdownMenuItem>
                  ) : null}
                  {showUnassign ? (
                    <DropdownMenuItem disabled={disabled} onClick={onUnassign}>
                      <Unlink className="size-3.5" />
                      {t("syncedPayments.actions.unassign")}
                    </DropdownMenuItem>
                  ) : null}
                  {showUnrecord ? (
                    <DropdownMenuItem disabled={disabled} onClick={onUnrecord}>
                      <FileX className="size-3.5" />
                      {t("syncedPayments.actions.removeRecord")}
                    </DropdownMenuItem>
                  ) : null}
                  {showReject ? (
                    <DropdownMenuItem disabled={disabled} onClick={onReject}>
                      <X className="size-3.5" />
                      {t("syncedPayments.actions.reject")}
                    </DropdownMenuItem>
                  ) : null}
                  {showIgnore ? (
                    <DropdownMenuItem disabled={disabled} onClick={onIgnore}>
                      <EyeOffIcon className="size-3.5" />
                      {t("syncedPayments.actions.ignore")}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </>
        ) : undefined
      }
    >
      <MobileRowCardDetail label={t("syncedPayments.fields.transactionTime")}>
        {formatDateTime(payment.transactionTime)}
      </MobileRowCardDetail>
      {showBreakdown ? (
        <MobileRowCardDetail label={t("syncedPayments.fields.paymentAmount")}>
          <span className="tabular-nums">{currencyFormat(paymentAmount)}</span>
        </MobileRowCardDetail>
      ) : null}
      {showBreakdown && tip > 0 ? (
        <MobileRowCardDetail label={t("syncedPayments.fields.tip")}>
          <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
            +{currencyFormat(tip)}
          </span>
        </MobileRowCardDetail>
      ) : null}
      <MobileRowCardDetail label={t("syncedPayments.fields.amount")}>
        <span className="font-medium tabular-nums">
          {currencyFormat(payment.amount)}
        </span>
      </MobileRowCardDetail>
      {payment.appointment ? (
        <>
          <MobileRowCardDetail label={t("syncedPayments.fields.appointment")}>
            <Link
              href={`/dashboard/appointments/${payment.appointment._id}`}
              variant="underline"
            >
              {payment.appointment.service.name}
            </Link>
          </MobileRowCardDetail>
          <MobileRowCardDetail label={t("syncedPayments.fields.dateTime")}>
            <Link
              href={`/dashboard/appointments/${payment.appointment._id}`}
              variant="underline"
            >
              {formatAppointmentTime(payment.appointment.dateTime)}
            </Link>
          </MobileRowCardDetail>
        </>
      ) : null}
      {customer ? (
        <MobileRowCardDetail label={t("syncedPayments.fields.customer")}>
          <Link
            href={`/dashboard/customers/${customer._id}`}
            variant="underline"
          >
            <CustomerName customer={customer} />
          </Link>
        </MobileRowCardDetail>
      ) : null}
      {showSuggestions ? (
        <div className="mt-1 flex flex-col gap-2 border-t pt-2">
          <p className="text-xs font-medium uppercase tracking-wide">
            {t("syncedPayments.sections.suggestions")}
          </p>
          {otherSuggestions.map((suggestion) => {
            const suggestionAppointment = suggestion.appointment;
            const suggestionCustomer = suggestionAppointment?.customer;
            const appointmentHref = `/dashboard/appointments/${suggestion.appointmentId}`;
            const score = Math.round(suggestion.score * 100);
            const matchSummary = suggestion.reason
              ? t("syncedPayments.fields.matchSummary", {
                  score,
                  reason: t(
                    `syncedPayments.reason.${suggestion.reason}` as AdminKeys,
                  ),
                })
              : t("syncedPayments.fields.matchScore", { score });

            return (
              <div
                key={suggestion.appointmentId}
                className="flex flex-col gap-0.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    {suggestionAppointment ? (
                      <>
                        <Link
                          href={appointmentHref}
                          variant="underline"
                          className="block truncate text-sm"
                        >
                          {suggestionAppointment.service.name}
                        </Link>
                        <Link
                          href={appointmentHref}
                          variant="underline"
                          className="block truncate text-sm text-muted-foreground"
                        >
                          {formatAppointmentTime(
                            suggestionAppointment.dateTime,
                          )}
                        </Link>
                        {suggestionCustomer ? (
                          <Link
                            href={`/dashboard/customers/${suggestionCustomer._id}`}
                            variant="underline"
                            className="block truncate text-sm text-muted-foreground"
                          >
                            <CustomerName customer={suggestionCustomer} />
                          </Link>
                        ) : null}
                      </>
                    ) : (
                      <p className="truncate text-sm text-foreground">
                        {suggestion.appointmentId}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    className="shrink-0"
                    disabled={disabled}
                    onClick={() =>
                      onAssignSuggestion?.(suggestion.appointmentId)
                    }
                  >
                    {payment.appointmentId
                      ? t("syncedPayments.actions.reassign")
                      : t("syncedPayments.actions.assign")}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{matchSummary}</p>
              </div>
            );
          })}
        </div>
      ) : null}
    </MobileRowCard>
  );
};

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function SyncedPaymentCardSkeleton() {
  return (
    <AutoSkeleton loading>
      <MobileRowCard
        select={
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border">
            Icon
          </span>
        }
        title="Provider name"
        status={
          <Badge size="sm" className="border">
            Matched
          </Badge>
        }
        footer={
          <>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <Button size="sm">Confirm</Button>
            </div>
            <Button variant="ghost" size="icon" className="size-8 shrink-0">
              <MoreHorizontal className="size-3.5" />
            </Button>
          </>
        }
      >
        <MobileRowCardDetail label="Transaction time">
          Mon, Jan 1, 10:00 AM
        </MobileRowCardDetail>
        <MobileRowCardDetail label="Payment">$00.00</MobileRowCardDetail>
        <MobileRowCardDetail label="Tip">+$0.00</MobileRowCardDetail>
        <MobileRowCardDetail label="Amount">$00.00</MobileRowCardDetail>
        <MobileRowCardDetail label="Appointment">
          Service · Jan 1, 10:00 AM
        </MobileRowCardDetail>
        <MobileRowCardDetail label="Customer">
          Customer name
        </MobileRowCardDetail>
      </MobileRowCard>
    </AutoSkeleton>
  );
}
