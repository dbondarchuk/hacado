"use client";

import { useI18n } from "@hacado/i18n/client";
import { Payment, PaymentSummary } from "@hacado/types/booking";
import { Button } from "@hacado/ui/button";
import { useIsMobile } from "@hacado/ui/hooks";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { X } from "lucide-react";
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

  const isMobile = useIsMobile();

  const onPaymentUpdated = () => {
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children ? <DialogTrigger asChild>{children}</DialogTrigger> : null}
      <DialogContent className="sm:max-w-md gap-0 overflow-hidden p-0" noClose>
        <DialogTitle className="sr-only">{t("paymentsList.title")}</DialogTitle>
        <PaymentCard
          payment={payment}
          onDelete={onPaymentUpdated}
          onRefund={onPaymentUpdated}
          headerEnd={
            isMobile ? null : (
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="-mr-1.5 size-8 text-muted-foreground"
                >
                  <X />
                  <span className="sr-only">{t("common.buttons.close")}</span>
                </Button>
              </DialogClose>
            )
          }
        />
      </DialogContent>
    </Dialog>
  );
};
