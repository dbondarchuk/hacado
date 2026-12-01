"use client";

import { useI18n } from "@hacado/i18n/client";
import { Appointment } from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import { Button } from "@hacado/ui/button";
import { canUpdateAppointment } from "@hacado/utils/permissions";
import { BanknoteArrowUp } from "lucide-react";
import { TabEmptyState } from "../../page/tab-empty-state";
import { AddUpdatePaymentDialog, PaymentMobileCard } from "../../payments";

type PaymentsTabProps = {
  appointment: Appointment;
};

export const PaymentsTab = ({ appointment }: PaymentsTabProps) => {
  const t = useI18n("admin");
  const { user } = useAuth();
  const canUpdate = canUpdateAppointment(user, appointment.memberId);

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
    <div className="flex flex-col gap-3">
      {addPaymentButton}
      <div className="flex flex-col gap-2">
        {payments.map((payment) => (
          <PaymentMobileCard
            key={payment._id}
            data={{
              ...payment,
              customerName: appointment.customer?.name,
              appointmentId: payment.appointmentId ?? appointment._id,
            }}
            hideAppointment
          />
        ))}
      </div>
    </div>
  );
};
