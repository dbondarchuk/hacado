"use client";

import { useI18n } from "@hacado/i18n/client";
import { Payment, PaymentSummary } from "@hacado/types/booking";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { useRouter } from "next/navigation";
import React from "react";
import { PaymentCard } from "./payment-card";

export type PaymentDetailsDialogProps = {
  payment: Payment | PaymentSummary;
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const PaymentDetailsDialog: React.FC<PaymentDetailsDialogProps> = ({
  payment,
  children,
  open,
  onOpenChange,
}) => {
  const router = useRouter();
  const t = useI18n("admin");

  const onPaymentUpdated = () => {
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children ? <DialogTrigger asChild>{children}</DialogTrigger> : null}
      <DialogContent className="sm:max-w-md gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">{t("paymentsList.title")}</DialogTitle>
        <PaymentCard
          payment={payment}
          onDelete={onPaymentUpdated}
          onRefund={onPaymentUpdated}
        />
      </DialogContent>
    </Dialog>
  );
};
