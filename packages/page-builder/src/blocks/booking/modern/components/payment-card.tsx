import { PaymentAppForms } from "@hacado/app-store/payment-forms";
import { useI18n } from "@hacado/i18n/client";
import { BookingPaymentReceived } from "@hacado/ui/booking-payment-received";
import { BookingPaymentTips } from "@hacado/ui/booking-payment-tips";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import { formatAmount } from "@hacado/utils/currency";
import { CreditCard } from "lucide-react";
import { useCallback, useRef } from "react";
import { useScheduleContext } from "./context";
import { simulatedPaymentAmount } from "./simulation";

export const PaymentCard: React.FC = () => {
  const { isSimulation, simulatedPayment } = useScheduleContext();
  if (isSimulation && simulatedPayment) return <SimulatedPaymentCard />;

  return <LivePaymentCard />;
};

const SimulatedPaymentCard: React.FC = () => {
  const { price, simulatedPayment, onSubmit } = useScheduleContext();
  const currencyFormat = useCurrencyFormat();
  const amount = simulatedPaymentAmount(simulatedPayment, price);
  const remaining = Math.max(0, price - amount);

  return (
    <div className="space-y-6 payment-card card-container">
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          Simulated payment
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This is a demonstration. No payment will be taken.
        </p>
      </div>
      <div className="space-y-5 rounded-lg border p-4 sm:p-6">
        <div className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <span>Service total</span>
            <span>{currencyFormat(price)}</span>
          </div>
          <div className="flex justify-between gap-4 font-semibold">
            <span>Due today</span>
            <span>{currencyFormat(amount)}</span>
          </div>
          <div className="flex justify-between gap-4 text-muted-foreground">
            <span>Remaining balance</span>
            <span>{currencyFormat(remaining)}</span>
          </div>
        </div>
        <div className="space-y-3 border-t pt-5">
          <p className="text-sm font-medium">Test card</p>
          <div className="space-y-2">
            <Label htmlFor="demo-card-number">Card number</Label>
            <Input
              id="demo-card-number"
              value="•••• •••• •••• 4242"
              readOnly
              autoComplete="off"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="demo-card-expiry">Expiry</Label>
              <Input
                id="demo-card-expiry"
                value="12 / 34"
                readOnly
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="demo-card-cvc">Security code</Label>
              <Input
                id="demo-card-cvc"
                value="•••"
                readOnly
                autoComplete="off"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Example card details are prefilled. Do not enter real card
            information.
          </p>
        </div>
        <Button type="button" className="w-full" onClick={() => onSubmit()}>
          Simulate payment
        </Button>
      </div>
    </div>
  );
};

const LivePaymentCard: React.FC = () => {
  const t = useI18n("translation");
  const currencyFormat = useCurrencyFormat();

  const {
    paymentInformation: paymentForm,
    setPaymentInformation,
    fetchPaymentInformation,
    onSubmit,
    price,
    basePrice,
    discountAmount,
    selectedAppointmentOption,
    isLoading,
  } = useScheduleContext();

  const lastTipAmountRef = useRef(0);

  const handleTipAmountChange = useCallback(
    async (tipAmount: number) => {
      if (tipAmount === lastTipAmountRef.current) {
        return;
      }

      lastTipAmountRef.current = tipAmount;
      try {
        const data = await fetchPaymentInformation(tipAmount);
        if (data) {
          setPaymentInformation(data);
        }
      } catch {
        // fetchPaymentInformation already toasts
      }
    },
    [fetchPaymentInformation, setPaymentInformation],
  );

  const markPaidAndSubmit = useCallback(() => {
    if (!paymentForm) return;

    setPaymentInformation({
      ...paymentForm,
      intent: { ...paymentForm.intent, status: "paid" },
    });

    void onSubmit(paymentForm.intent._id);
  }, [onSubmit, paymentForm, setPaymentInformation]);

  if (!paymentForm || !price) return null;

  const isPaid = paymentForm.intent.status === "paid";
  const Form = PaymentAppForms[paymentForm.intent.appName];

  const isFullPayment = paymentForm.amountTotal === price;
  const percentage = formatAmount((paymentForm.amountTotal / price) * 100);
  const remainingBalance = price - paymentForm.amount - paymentForm.amountPaid;

  return (
    <div className="space-y-6 payment-card card-container">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-foreground payment-card-title card-title">
          {t(
            isFullPayment
              ? "booking.payment.fullPaymentRequiredTitle"
              : "booking.payment.depositRequiredTitle",
          )}
        </h2>
        <p className="text-xs text-muted-foreground payment-card-description card-description">
          {t(
            isFullPayment
              ? "booking.payment.fullPaymentRequiredDescription"
              : paymentForm.isFixedAmount
                ? "booking.payment.fixedAmountRequiredDescription"
                : "booking.payment.depositRequiredDescription",
            {
              percentage,
              amount: currencyFormat(paymentForm.amountTotal),
            },
          )}
        </p>
      </div>

      <div className="border rounded-lg p-6">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <CreditCard className="w-6 h-6 text-primary" />
          </div>
          <p className="text-2xl font-bold text-foreground">
            {currencyFormat(paymentForm.amount)}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {t("booking.payment.amount.deposit")}
          </p>
        </div>

        <div className="space-y-2 mb-6">
          <div className="flex justify-between text-xs payment-card-service-total">
            <span className="text-muted-foreground payment-card-service-total-label">
              {t("booking.payment.subtotal")}
            </span>
            <span className="text-foreground payment-card-service-total-amount">
              {currencyFormat(basePrice)}
            </span>
          </div>
          {!!discountAmount && (
            <div className="flex justify-between text-xs payment-card-service-total">
              <span className="text-muted-foreground payment-card-service-total-label">
                {t("booking.payment.discount")}
              </span>
              <span className="text-destructive payment-card-service-total-amount">
                {currencyFormat(-1 * discountAmount)}
              </span>
            </div>
          )}
          {!!paymentForm.giftCards?.length && (
            <div className="flex justify-between text-xs payment-card-service-total">
              <span className="text-muted-foreground payment-card-service-total-label">
                {t("booking.payment.giftCards")}
              </span>
              <span className="text-destructive payment-card-service-total-amount">
                {currencyFormat(
                  -1 *
                    paymentForm.giftCards.reduce(
                      (acc, giftCard) => acc + giftCard.amountApplied,
                      0,
                    ),
                )}
              </span>
            </div>
          )}
          <div className="border-b pb-2" />
          <div className="flex justify-between text-sm payment-card-service-total">
            <span className="text-muted-foreground payment-card-service-total-label">
              {t("booking.payment.total")}
            </span>
            <span className="text-foreground payment-card-service-total-amount">
              {currencyFormat(price - paymentForm.amountPaid)}
            </span>
          </div>
          <div className="flex justify-between text-sm payment-card-deposit">
            <span className="text-muted-foreground payment-card-deposit-label">
              {t(
                isFullPayment
                  ? "booking.payment.fullPayment"
                  : "booking.payment.deposit",
              )}
            </span>
            <span className="text-foreground payment-card-deposit-amount">
              {currencyFormat(paymentForm.amount)}
            </span>
          </div>
          <div className="border-t pt-4 flex justify-between text-sm">
            <span className="font-medium text-foreground payment-card-remaining-balance-label">
              {t("booking.payment.remainingBalance")}
            </span>
            <span className="font-semibold text-foreground payment-card-remaining-balance-amount">
              {currencyFormat(remainingBalance)}
            </span>
          </div>
        </div>

        {!isFullPayment && (
          <p className="text-xs text-muted-foreground mb-4">
            {t("booking.payment.remainingBalanceDescription", {
              remainingBalance: currencyFormat(remainingBalance),
            })}
          </p>
        )}

        {!isPaid && (
          <BookingPaymentTips
            tips={selectedAppointmentOption?.tips}
            chargeAmount={paymentForm.amount}
            amountTotal={paymentForm.amountTotal}
            amountPaid={paymentForm.amountPaid}
            disabled={isLoading}
            className="mb-6"
            onDebouncedTipAmountChange={handleTipAmountChange}
          />
        )}

        {isPaid ? (
          <BookingPaymentReceived
            isLoading={isLoading}
            onComplete={markPaidAndSubmit}
            className="payment-card-form payment-form"
          />
        ) : (
          <Form
            {...paymentForm.formProps}
            intent={paymentForm.intent}
            onSubmit={markPaidAndSubmit}
            className={cn(
              "payment-card-form payment-form",
              paymentForm.formProps?.className,
            )}
          />
        )}
      </div>
    </div>
  );
};
