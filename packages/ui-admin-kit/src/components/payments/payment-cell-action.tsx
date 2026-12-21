"use client";

import { paymentsApi } from "@hacado/api-sdk/admin/payments";
import { useI18n } from "@hacado/i18n/client";
import {
  InStorePaymentUpdateModel,
  PaymentSummary,
} from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import { AlertModal } from "@hacado/ui/alert-modal";
import { Button } from "@hacado/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { toastPromise } from "@hacado/ui/sonner";
import {
  canManageSyncedPayments,
  hasPermission,
} from "@hacado/utils/permissions";
import {
  Calendar,
  Copy,
  Edit,
  MoreHorizontal,
  QrCode,
  RotateCcw,
  Send,
  Trash,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AddUpdatePaymentDialog } from "./add-update-payment-dialog";
import { ManageSyncedPaymentDialog } from "./manage-synced-payment-dialog";
import { PaymentLinkQrCodeDialog } from "./payment-link-qr-code-dialog";
import { canRefundPayment, PaymentRefundDialog } from "./payment-refund-dialog";
import { ResendPaymentLinkDialog } from "./resend-payment-link-dialog";

type PaymentCellActionFlagsOptions = {
  hideViewAppointment?: boolean;
  canManageSynced?: boolean;
  canUpdateStandalone?: boolean;
};

export function getPaymentCellActionFlags(
  payment: PaymentSummary,
  {
    hideViewAppointment = false,
    canManageSynced = false,
    canUpdateStandalone = true,
  }: PaymentCellActionFlagsOptions = {},
) {
  const { method, status, appointmentId, disableUpdate, source, externalId } =
    payment as PaymentSummary & {
      disableUpdate?: boolean;
      source?: string;
      externalId?: string;
    };

  const syncedExternalId =
    method === "in-person-card" &&
    source === "synced" &&
    externalId &&
    status === "paid"
      ? externalId
      : undefined;

  const isPendingPaymentLink =
    method === "payment-link" && status === "pending";

  const canUpdateInStore =
    (!!appointmentId || canUpdateStandalone) &&
    method !== "online" &&
    method !== "gift-card" &&
    method !== "payment-link" &&
    !disableUpdate;

  const canRefund = canRefundPayment(payment);
  const showViewAppointment = !!appointmentId && !hideViewAppointment;
  const showManageSynced = canManageSynced && !!syncedExternalId;
  const hasOtherActions =
    showViewAppointment ||
    canUpdateInStore ||
    showManageSynced ||
    isPendingPaymentLink;

  return {
    method,
    status,
    appointmentId,
    syncedExternalId,
    isPendingPaymentLink,
    canUpdateInStore,
    canRefund,
    showViewAppointment,
    showManageSynced,
    hasActions: hasOtherActions || canRefund,
    onlyRefund: canRefund && !hasOtherActions,
  };
}

type PaymentCellActionProps = {
  payment: PaymentSummary;
  /** Hide the “view appointment” menu item (e.g. when already on that appointment). */
  hideViewAppointment?: boolean;
};

export function PaymentCellAction({
  payment,
  hideViewAppointment = false,
}: PaymentCellActionProps) {
  const t = useI18n("admin");
  const router = useRouter();
  const { user } = useAuth();
  const canManageSynced = canManageSyncedPayments(user);
  const [loading, setLoading] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const {
    appointmentId,
    syncedExternalId,
    isPendingPaymentLink,
    canUpdateInStore,
    canRefund,
    showViewAppointment,
    showManageSynced,
    hasActions,
  } = useMemo(
    () =>
      getPaymentCellActionFlags(payment, {
        hideViewAppointment,
        canManageSynced,
        canUpdateStandalone: hasPermission(user, "customer", "update"),
      }),
    [payment, hideViewAppointment, canManageSynced, user],
  );

  const onConfirmDelete = async () => {
    try {
      setLoading(true);
      await toastPromise(paymentsApi.deleteInstore(payment._id), {
        success: t("payment.card.deleteSuccess"),
        error: t("common.toasts.error"),
      });

      setIsDeleteOpen(false);
      router.refresh();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const onCopyLink = async () => {
    try {
      setLoading(true);
      await toastPromise(
        (async () => {
          const { url } = await paymentsApi.getPaymentLinkUrl(payment._id);
          await navigator.clipboard.writeText(url);
        })(),
        {
          success: t("payment.card.linkCopied"),
          error: t("common.toasts.error"),
        },
      );
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const onCancelLink = async () => {
    try {
      setLoading(true);
      await toastPromise(paymentsApi.cancelPaymentLink(payment._id), {
        success: t("common.toasts.saved"),
        error: t("common.toasts.error"),
      });

      router.refresh();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (!hasActions) {
    return null;
  }

  return (
    <>
      <AlertModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={onConfirmDelete}
        loading={loading}
      />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <span className="sr-only">{t("common.openMenu")}</span>
            <MoreHorizontal className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>
            {t("paymentsList.table.cellAction.actions")}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {showViewAppointment ? (
            <DropdownMenuItem asChild>
              <Link
                href={`/dashboard/appointments/${appointmentId}`}
                className="text-foreground"
              >
                <Calendar className="size-3.5" />{" "}
                {t("paymentsList.table.cellAction.viewAppointment")}
              </Link>
            </DropdownMenuItem>
          ) : null}
          {isPendingPaymentLink ? (
            <>
              <PaymentLinkQrCodeDialog paymentId={payment._id}>
                <DropdownMenuItem
                  onSelect={(event) => event.preventDefault()}
                  disabled={loading}
                >
                  <QrCode className="size-3.5" /> {t("payment.card.showQrCode")}
                </DropdownMenuItem>
              </PaymentLinkQrCodeDialog>
              <DropdownMenuItem onClick={onCopyLink} disabled={loading}>
                <Copy className="size-3.5" /> {t("payment.card.copyLink")}
              </DropdownMenuItem>
              <ResendPaymentLinkDialog
                payment={payment}
                onSuccess={() => router.refresh()}
              >
                {(sendLabel) => (
                  <DropdownMenuItem
                    onSelect={(event) => event.preventDefault()}
                    disabled={loading}
                  >
                    <Send className="size-3.5" /> {sendLabel}
                  </DropdownMenuItem>
                )}
              </ResendPaymentLinkDialog>
              <DropdownMenuItem onClick={onCancelLink} disabled={loading}>
                <XCircle className="size-3.5" /> {t("payment.card.cancelLink")}
              </DropdownMenuItem>
            </>
          ) : null}
          {canUpdateInStore ? (
            <>
              <AddUpdatePaymentDialog
                paymentId={payment._id}
                payment={payment as InStorePaymentUpdateModel}
                onSuccess={() => router.refresh()}
              >
                <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
                  <Edit className="size-3.5" />{" "}
                  {t("paymentsList.table.cellAction.update")}
                </DropdownMenuItem>
              </AddUpdatePaymentDialog>
              <DropdownMenuItem onClick={() => setIsDeleteOpen(true)}>
                <Trash className="size-3.5" />{" "}
                {t("paymentsList.table.cellAction.delete")}
              </DropdownMenuItem>
            </>
          ) : null}
          {showManageSynced && syncedExternalId ? (
            <ManageSyncedPaymentDialog
              externalId={syncedExternalId}
              onUpdated={() => router.refresh()}
            >
              <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
                <Edit className="size-3.5" />{" "}
                {t("paymentsList.table.cellAction.manageSyncedPayment")}
              </DropdownMenuItem>
            </ManageSyncedPaymentDialog>
          ) : null}
          {canRefund ? (
            <PaymentRefundDialog payment={payment}>
              <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
                <RotateCcw className="size-3.5" />{" "}
                {t("paymentsList.table.cellAction.refund")}
              </DropdownMenuItem>
            </PaymentRefundDialog>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
