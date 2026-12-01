"use client";

import { useI18n } from "@hacado/i18n/client";
import { Payment } from "@hacado/types/booking";
import { AddUpdatePaymentDialog } from "@hacado/ui-admin-kit/payments";
import { TableToolbarActionLabel } from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";

export function AddPaymentButton({
  customerId,
  labelKey = "paymentsList.addPayment",
  standalone = false,
}: {
  customerId?: string;
  labelKey?: "paymentsList.addPayment" | "customers.addPayment";
  /** Use outside the table toolbar (e.g. empty state). */
  standalone?: boolean;
}) {
  const t = useI18n("admin");
  const router = useRouter();

  const onSuccess = (_payment: Payment) => {
    router.refresh();
  };

  const label = t(labelKey);

  return (
    <AddUpdatePaymentDialog
      {...(customerId ? { customerId } : {})}
      onSuccess={onSuccess}
    >
      <Button
        variant="default"
        size={standalone ? "md" : "sm"}
        aria-label={label}
      >
        <Plus className="h-4 w-4" />
        {standalone ? (
          label
        ) : (
          <TableToolbarActionLabel>{label}</TableToolbarActionLabel>
        )}
      </Button>
    </AddUpdatePaymentDialog>
  );
}
