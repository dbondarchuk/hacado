"use client";

import { useI18n } from "@hacado/i18n/client";
import { Appointment, Payment } from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import { Button } from "@hacado/ui/button";
import { canUpdateAppointment } from "@hacado/utils/permissions";
import { BanknoteArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { TabEmptyState } from "../../page/tab-empty-state";
import { AddUpdatePaymentDialog, PaymentCard } from "../../payments";

type PaymentsTabProps = {
  appointment: Appointment;
};

export const PaymentsTab = ({ appointment }: PaymentsTabProps) => {
  const t = useI18n("admin");
  const router = useRouter();
  const { user } = useAuth();
  const canUpdate = canUpdateAppointment(user, appointment.memberId);
  const onRefund = (payment: Payment) => {
    const existingPayment = appointment.payments?.find(
      (p) => p._id === payment._id,
    );

    if (existingPayment) {
      Object.assign(existingPayment, payment);
    }

    router.refresh();
  };

  const payments = appointment.payments ?? [];
  const hasPayments = payments.length > 0;
  const addPaymentButton = canUpdate ? (
    <AddUpdatePaymentDialog
      appointmentId={appointment._id}
      customerId={appointment.customerId}
      onSuccess={(payment) => {
        appointment.payments = [...(appointment.payments || []), payment];
      }}
    >
      <Button
        variant="primary"
        className={hasPayments ? "w-full" : undefined}
        size="md"
      >
        <BanknoteArrowUp /> {t("appointments.payments.addPayment")}
      </Button>
    </AddUpdatePaymentDialog>
  ) : null;

  if (!hasPayments) {
    return (
      <TabEmptyState
        title={t("appointments.payments.noPayments")}
        description={t("appointments.payments.noPaymentsDescription")}
        action={addPaymentButton}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 @container/payments">
      {addPaymentButton}
      <div className="grid grid-cols-1 @2xl/payments:grid-cols-2 @4xl/payments:grid-cols-3 gap-2 py-2">
        {payments.map((payment) => (
          <PaymentCard
            payment={{
              ...payment,
              customerName: appointment.customer?.name,
            }}
            key={payment._id}
            onRefund={canUpdate ? onRefund : undefined}
            onDelete={
              canUpdate
                ? (payment) => {
                    appointment.payments = appointment.payments?.filter(
                      (p) => p._id !== payment._id,
                    );
                  }
                : undefined
            }
          />
        ))}
      </div>
    </div>
  );
};
