"use client";
import { paymentsApi } from "@hacado/api-sdk/admin/payments";
import { useI18n } from "@hacado/i18n/client";
import type { Payment } from "@hacado/types/booking";
import { PaymentCard } from "@hacado/ui-admin-kit/payments";
import { Button } from "@hacado/ui/button";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Spinner } from "@hacado/ui/spinner";
import { useEffect, useState } from "react";
import type { AppInsightMaterialViewProps } from "../../insight-materials";

export function PaymentLinkInsightMaterial({
  preparation,
  busy,
  allowActions,
  onSave,
  section = "preview",
}: AppInsightMaterialViewProps) {
  const t = useI18n("app_payment-links_admin");
  const formatCurrency = useCurrencyFormat();
  const [payment, setPayment] = useState<Payment>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const id = preparation.result?.id;
  useEffect(() => {
    setPayment(undefined);
    setError(false);
    if (section === "actions" || !id) return;

    let active = true;
    const load = () =>
      void paymentsApi
        .getPayment(id)
        .then((value) => {
          if (active) {
            setPayment(value);
            setError(false);
          }
        })
        .catch(() => {
          if (active) setError(true);
        });

    load();
    const interval = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [id, attempt, section]);

  if (id) {
    if (section === "actions") return null;

    if (payment) return <PaymentCard payment={payment} />;
    if (error) {
      return (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-destructive">{t("insights.loadError")}</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t("insights.retry")}
          </Button>
        </div>
      );
    }

    return <Spinner />;
  }

  const data = preparation.result?.data ?? {};
  if (section === "actions") {
    return (
      <Button size="sm" disabled={busy || !allowActions} onClick={onSave}>
        {busy && <Spinner />}
        {t("insights.create")}
      </Button>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">
        {String(data.customerName ?? "")} -{" "}
        {formatCurrency(Number(data.amount ?? 0))}
      </p>
      <p className="text-sm text-muted-foreground">
        {t("insights.draftDescription")}
      </p>
    </div>
  );
}
