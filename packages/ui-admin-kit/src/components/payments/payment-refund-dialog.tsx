"use client";

import { paymentsApi } from "@hacado/api-sdk/admin/payments";
import { useI18n } from "@hacado/i18n/client";
import {
  getPaymentProcessorRefundTarget,
  Payment,
  PaymentSummary,
} from "@hacado/types/booking";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@hacado/ui/alert-dialog";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat } from "@hacado/ui/context";
import { CurrencyPercentageInput } from "@hacado/ui/currency-percentage-input";
import { Label } from "@hacado/ui/label";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { formatAmount } from "@hacado/utils/currency";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { useSensitiveAction } from "../auth/sensitive-action-dialog";
import { getPaymentMethod } from "./payment-method-display";

type PendingRefund = { key: string; amount: number };

function readPendingRefund(paymentId: string): PendingRefund | null {
  try {
    const stored = sessionStorage.getItem(`hacado:refund:${paymentId}`);
    if (!stored) return null;

    const value = JSON.parse(stored) as Partial<PendingRefund>;
    return typeof value.key === "string" && typeof value.amount === "number"
      ? { key: value.key, amount: value.amount }
      : null;
  } catch {
    return null;
  }
}

function writePendingRefund(paymentId: string, value: PendingRefund | null) {
  try {
    if (value) {
      sessionStorage.setItem(
        `hacado:refund:${paymentId}`,
        JSON.stringify(value),
      );
    } else sessionStorage.removeItem(`hacado:refund:${paymentId}`);
  } catch {
    // Refunds still work if browser storage is unavailable, but reloads cannot retain the retry key.
  }
}

export function canRefundPayment(payment: Payment | PaymentSummary): boolean {
  const totalRefunded =
    payment.refunds?.reduce((acc, refund) => acc + refund.amount, 0) || 0;

  const isRefundableStatus =
    payment.status === "paid" ||
    (payment.status === "refunded" && totalRefunded < payment.amount);

  if (!isRefundableStatus) {
    return false;
  }

  if (payment.method === "gift-card") {
    return true;
  }

  return getPaymentProcessorRefundTarget(payment) !== null;
}

export type PaymentRefundDialogProps = {
  payment: Payment | PaymentSummary;
  onSuccess?: (payment: Payment) => void;
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const PaymentRefundDialog: React.FC<PaymentRefundDialogProps> = ({
  payment,
  onSuccess,
  children,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}) => {
  const t = useI18n();
  const router = useRouter();
  const currencyFormat = useCurrencyFormat();
  const { method, ...rest } = payment;

  const [internalOpen, setInternalOpen] = useState(false);
  const [isRefundInProgress, setIsRefundInProgress] = useState(false);
  // Keep the same key for retries, including after reauthentication or a reload.
  // useId() is too short for refundPaymentSchema (min 8).
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    crypto.randomUUID(),
  );

  const { requireSensitiveAction } = useSensitiveAction();

  const isOpen = controlledOpen ?? internalOpen;
  const setIsOpen = controlledOnOpenChange ?? setInternalOpen;

  const totalRefunded =
    payment.refunds?.reduce((acc, refund) => acc + refund.amount, 0) || 0;

  const [amount, setAmount] = useState(payment.amount - totalRefunded);
  const [refundFees, setRefundFees] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const pending = readPendingRefund(payment._id);
    if (pending) {
      setAmount(pending.amount);
      setIdempotencyKey(pending.key);
    }
  }, [isOpen, payment._id]);

  const commitValue = useCallback(
    (value: number) => {
      const newAmount = Math.min(
        payment.amount - totalRefunded,
        formatAmount(value),
      );

      setAmount(newAmount);
    },
    [payment.amount, totalRefunded],
  );

  const refundableAmount =
    payment.amount -
    totalRefunded -
    (!refundFees
      ? payment.fees?.reduce((acc, fee) => acc + fee.amount, 0) || 0
      : 0);

  useEffect(() => {
    if (amount > refundableAmount) {
      commitValue(refundableAmount);
    }
  }, [amount, refundableAmount, commitValue]);

  const onOpenChange = useCallback(
    (open: boolean) => {
      setIsOpen(open);
      if (open) {
        const pending = readPendingRefund(payment._id);
        setAmount(pending?.amount ?? payment.amount - totalRefunded);
        setIdempotencyKey(pending?.key ?? crypto.randomUUID());
      }
    },
    [setIsOpen, payment._id, payment.amount, totalRefunded],
  );

  const refund = useCallback(
    async (refundAmount: number) => {
      try {
        if (
          refundAmount <= 0 ||
          refundAmount > payment.amount - totalRefunded
        ) {
          throw new Error("Invalid refund amount");
        }

        const pending = readPendingRefund(payment._id);
        if (pending && pending.amount !== refundAmount) {
          throw new Error(
            "A previous refund attempt must be retried with the same amount",
          );
        }

        const requestKey = pending?.key ?? idempotencyKey;
        writePendingRefund(payment._id, {
          key: requestKey,
          amount: refundAmount,
        });

        setIsRefundInProgress(true);

        const result = await paymentsApi.refundPayment(
          payment._id,
          refundAmount,
          { idempotencyKey: requestKey },
        );

        if (!result.success && result.code === "needs_reauth") {
          setIsRefundInProgress(false);
          requireSensitiveAction({ level: "elevated", scope: "refund" }, () =>
            refund(refundAmount),
          );

          return;
        }

        if (!result.success) {
          throw new Error(`Refund has failed: ${result.error}`);
        }

        writePendingRefund(payment._id, null);
        toast.success(t("admin.payment.toasts.refundSuccess"), {
          description: t("admin.payment.toasts.refundSuccessDescription"),
        });

        onSuccess?.(result.payment);
        setIsOpen(false);
        router.refresh();
      } catch (error) {
        console.error(error);
        toast.error(t("admin.payment.toasts.refundError"), {
          description: t("admin.payment.toasts.refundErrorDescription"),
        });
      } finally {
        setIsRefundInProgress(false);
      }
    },
    [
      payment._id,
      payment.amount,
      totalRefunded,
      t,
      onSuccess,
      setIsOpen,
      router,
      idempotencyKey,
      requireSensitiveAction,
    ],
  );

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      {children && (
        <AlertDialogTrigger asChild disabled={isRefundInProgress}>
          {children}
        </AlertDialogTrigger>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("admin.payment.card.confirmRefund")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("admin.payment.card.confirmRefundDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="bg-muted/30 dark:bg-muted/80 text-foreground font-normal rounded-lg p-4">
          <h4 className="font-semibold mb-3">
            {t("admin.payment.card.refundDetails")}
          </h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-sm">
                {t("admin.payment.card.paymentMethod")}
              </span>
              <span className="font-semibold">
                {t(
                  getPaymentMethod(
                    method,
                    "appName" in rest ? rest.appName : undefined,
                  ),
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span>{t("admin.payment.card.originalAmount")}</span>
              <span className="font-semibold">
                {currencyFormat(payment.amount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>{t("admin.payment.card.totalRefunded")}</span>
              <span className="font-semibold">
                {currencyFormat(totalRefunded)}
              </span>
            </div>
            <div className="border-t pt-2 mt-2">
              <div className="flex justify-between items-center font-semibold">
                <div className="flex flex-col gap-2">
                  <span>{t("admin.payment.card.refundAmount")}</span>
                  {payment.fees?.length && payment.fees.length > 0 && (
                    <div className="flex flex-row gap-2 items-center">
                      <Checkbox
                        id={`refund-fees-${payment._id}`}
                        checked={refundFees}
                        onCheckedChange={(checked) => setRefundFees(!!checked)}
                        className="bg-background dark:bg-background"
                      />
                      <Label htmlFor={`refund-fees-${payment._id}`}>
                        {t("admin.payment.card.refundFees")}
                      </Label>
                    </div>
                  )}
                </div>
                <CurrencyPercentageInput
                  maxAmount={refundableAmount}
                  value={amount}
                  onChange={commitValue}
                />
              </div>
            </div>
          </div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRefundInProgress}>
            {t("admin.payment.card.cancel")}
          </AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => refund(amount)}
            disabled={
              isRefundInProgress ||
              amount <= 0 ||
              amount > payment.amount - totalRefunded
            }
          >
            {isRefundInProgress && <Spinner />}{" "}
            {t("admin.payment.card.confirmRefundButton", {
              amountFormatted: currencyFormat(amount),
            })}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
