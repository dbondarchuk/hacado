import { bookingApi } from "@hacado/api-sdk/client/booking";
import { useI18n, useLocale } from "@hacado/i18n/client";
import { shouldSkipLockedServiceStep } from "@hacado/types/booking";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import {
  useCurrencyFormat,
  useIsPageHeaderScrollable,
} from "@hacado/ui/context";
import { usePrevious } from "@hacado/ui/hooks";
import { Spinner } from "@hacado/ui/spinner";
import { Stepper } from "@hacado/ui/stepper";
import { durationToTime } from "@hacado/utils/time";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import { useEffect, useRef, type MutableRefObject } from "react";
import { BookingRestrictionBanner } from "../../components/booking-restriction-banner";
import { BookingOtpDialog } from "../../components/otp-dialog";
import { ConfirmationCard } from "./confirmation-card";
import { useScheduleContext } from "./context";
import { simulatedPaymentAmount } from "./simulation";
import { ScheduleSteps } from "./steps";
import { BookingSummaryCard } from "./summary-card";

const BookingNavButtons = ({ className }: { className?: string }) => {
  const ctx = useScheduleContext();
  const {
    currentStep,
    selectedAppointmentOption,
    duration,
    step,
    isLoading,
    areAppointmentOptionsLoading,
  } = ctx;

  const t = useI18n("translation");

  return (
    <div
      className={cn(
        "w-full flex justify-between gap-2 buttons-container",
        !step.prev.show(ctx) && "justify-end",
        className,
      )}
    >
      {step.prev.show(ctx) && (
        <Button
          variant="outline"
          className="back-button"
          onClick={() => step.prev.action(ctx)}
          disabled={
            !step.prev.isEnabled(ctx) ||
            isLoading ||
            areAppointmentOptionsLoading
          }
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          {t(step.prev.text ?? "common.buttons.back")}
        </Button>
      )}
      {step.next.show(ctx) && (
        <Button
          className="next-button"
          onClick={() => {
            if (!ctx.isEditor) {
              bookingApi.trackAdvanceFromUiStep(currentStep, {
                serviceId: selectedAppointmentOption?._id,
                memberId: ctx.selectedMemberId ?? undefined,
                duration,
              });
            }

            step.next.action(ctx);
          }}
          disabled={
            !step.next.isEnabled(ctx) ||
            isLoading ||
            areAppointmentOptionsLoading
          }
        >
          {ctx.isSimulation &&
          currentStep === "review" &&
          simulatedPaymentAmount(ctx.simulatedPayment, ctx.price) > 0
            ? "Continue to payment"
            : t(step.next.text ?? "common.buttons.next")}
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      )}
    </div>
  );
};

const CompactBookingSummary = () => {
  const { selectedAppointmentOption, dateTime, duration, price, basePrice } =
    useScheduleContext();

  const locale = useLocale();
  const currencyFormat = useCurrencyFormat();
  const t = useI18n("translation");

  if (!selectedAppointmentOption) {
    return null;
  }

  return (
    <div className="flex flex-col @xl/booking-container:flex-row gap-2 w-full">
      {!!basePrice && (
        <div className="text-left">
          <p className="text-xs text-muted-foreground amount-label">
            {t("booking.summary.estimates.amount")}
          </p>
          <p className="text-sm font-bold text-foreground flex items-center gap-2 amount-value">
            {currencyFormat(price)}
          </p>
        </div>
      )}
      <div
        className={cn(
          "text-left",
          !!basePrice &&
            "border-t pt-2 @xl/booking-container:border-t-0 @xl/booking-container:border-l @xl/booking-container:pl-2 @xl/booking-container:pt-0",
        )}
      >
        <p className="text-xs text-muted-foreground duration-label">
          {t("booking.summary.estimates.duration")}
        </p>
        <p className="text-sm font-bold text-foreground flex items-center gap-2 duration-value">
          {t("common.formats.durationHourMin", durationToTime(duration))}
        </p>
      </div>
      {!!dateTime && (
        <div className="text-left border-t pt-2 @xl/booking-container:border-t-0 @xl/booking-container:border-l @xl/booking-container:pl-2 @xl/booking-container:pt-0">
          <p className="text-xs text-muted-foreground">
            {t("booking.summary.estimates.dateTime")}
          </p>
          <p className="text-sm font-bold text-foreground flex items-center gap-2 duration-value">
            {DateTime.fromJSDate(dateTime.date)
              .set({
                hour: dateTime.time.hour,
                minute: dateTime.time.minute,
              })
              .setZone(dateTime.timeZone)
              .toLocaleString(DateTime.DATETIME_FULL, { locale })}
          </p>
        </div>
      )}
    </div>
  );
};

export const BookingLayout = ({
  simulatedConfirmation,
  scrollToTop,
  hideTitle,
  hideSteps,
  summaryPosition = "bottom",
  suppressNextScrollRef,
  className,
  ...props
}: {
  simulatedConfirmation?: { title: string; description: string };
  scrollToTop?: boolean;
  hideTitle?: boolean;
  hideSteps?: boolean;
  summaryPosition?: "bottom" | "right";
  /** Set before a programmatic step change that should not scroll. */
  suppressNextScrollRef?: MutableRefObject<boolean>;
  className?: string;
} & React.HTMLAttributes<HTMLDivElement>) => {
  const ctx = useScheduleContext();
  const {
    currentStep,
    isBookingConfirmed,
    paymentInformation,
    selectedAppointmentOption,
    steps,
    step,
    isLoading,
    areAppointmentOptionsLoading,
    isBookingRestricted,
    activeStaff,
    flowOrder,
    fields,
    setFields,
    setOtpVerified,
    setCurrentStep,
    fetchPaymentInformation,
    setPaymentInformation,
    onSubmit,
    otpReturnStep,
    otpDialogOpen,
    setOtpDialogOpen,
    setPackageBookingFlow,
    refreshBookingOptions,
  } = ctx;

  const topRef = useRef<HTMLDivElement>(null);
  const scrollToTopRef = useRef(!!scrollToTop);
  useEffect(() => {
    scrollToTopRef.current = !!scrollToTop;
  }, [scrollToTop]);

  const t = useI18n("translation");

  const StepContent = step.Content;
  const otpVerifiedInDialogRef = useRef(false);
  const summaryOnRight = summaryPosition === "right";
  const isHeaderScrollable = useIsPageHeaderScrollable();

  const previousStep = usePrevious(step, step);
  useEffect(() => {
    if (!scrollToTopRef.current || previousStep === step) return;

    if (suppressNextScrollRef?.current) {
      suppressNextScrollRef.current = false;
      return;
    }

    topRef?.current?.scrollIntoView();
  }, [previousStep, step, suppressNextScrollRef]);

  const filteredSteps = steps
    .filter((step) => {
      if (
        !paymentInformation?.intent?._id &&
        !(
          ctx.isSimulation &&
          simulatedPaymentAmount(ctx.simulatedPayment, ctx.price) > 0
        ) &&
        step === "payment"
      ) {
        return false;
      }

      if (
        ctx.isCustomerPackageLocked &&
        (step === "option" || step === "specialist" || step === "addons")
      ) {
        return false;
      }

      if (
        step === "addons" &&
        (!selectedAppointmentOption?.addons?.length ||
          ctx.purchasePackageId ||
          ctx.customerPackageId)
      ) {
        return false;
      }

      // OTP is a dialog, never a stepper step.
      if (step === "otp") {
        return false;
      }

      if (
        step === "option" &&
        shouldSkipLockedServiceStep(
          ctx.lockServiceId,
          selectedAppointmentOption,
        )
      ) {
        return false;
      }

      if (
        step === "specialist" &&
        (ctx.lockMemberId ||
          (flowOrder !== "specialist-first" && activeStaff.length <= 1))
      ) {
        return false;
      }

      return true;
    })
    .map((step) => ({
      id: step,
      label: t(`booking.steps.${step}`),
      icon: ScheduleSteps[step].icon,
    }));

  // Must use the filtered list: skipped steps (specialist/addons/payment) shift indices.
  const filteredCurrentStepIndex = filteredSteps.findIndex(
    (s) => s.id === currentStep,
  );

  const packageVerifyFlow =
    otpReturnStep === "packages" || otpReturnStep === "review";

  const showFooter =
    !isBookingConfirmed &&
    !areAppointmentOptionsLoading &&
    !isBookingRestricted;

  return (
    <div className={className} {...props}>
      <div ref={topRef} />
      <div
        className={cn(
          "mx-auto booking-container @container/booking-container [contain:layout]",
          summaryOnRight ? "max-w-5xl" : "max-w-3xl",
        )}
      >
        {!hideTitle && (
          <div className="text-center mb-8 title-container">
            <h1 className="text-xl font-semibold text-foreground mb-2 title-text">
              {t("booking.title")}
            </h1>
            <p className="text-sm text-muted-foreground description-text">
              {t("booking.description")}
            </p>
          </div>
        )}

        {!hideSteps && (
          <Stepper
            steps={filteredSteps}
            currentStepId={currentStep}
            isCompleted={(id, index) =>
              isBookingConfirmed || index < filteredCurrentStepIndex
            }
            className="mb-8"
          />
        )}

        {isBookingConfirmed ? (
          <ConfirmationCard simulatedConfirmation={simulatedConfirmation} />
        ) : isBookingRestricted ? (
          <BookingRestrictionBanner className="mb-6" />
        ) : summaryOnRight ? (
          <div className="flex flex-col @3xl/booking-container:grid @3xl/booking-container:grid-cols-[minmax(0,1fr)_minmax(14rem,18rem)] @3xl/booking-container:items-start gap-4 mb-6 booking-main-columns">
            <div className="relative min-w-0 bg-card border rounded-lg p-4 @md/booking-container:p-6 step-content-card">
              {isLoading && (
                <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-20 flex items-center justify-center rounded-lg">
                  <div className="flex flex-col items-center gap-3">
                    <Spinner className="w-8 h-8 text-primary" />
                    <span className="text-sm text-muted-foreground">
                      {t("common.aria.loading")}
                    </span>
                  </div>
                </div>
              )}
              <div className="step-content-container">
                <StepContent />
              </div>
              {showFooter && <BookingNavButtons className="mt-6" />}
            </div>
            {showFooter && (
              <BookingSummaryCard
                className={cn(
                  "@3xl/booking-container:sticky min-w-0",
                  isHeaderScrollable
                    ? "@3xl/booking-container:top-20"
                    : "@3xl/booking-container:top-4",
                )}
              />
            )}
          </div>
        ) : (
          <div className="mb-6 relative step-content-container">
            {isLoading && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-20 flex items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                  <Spinner className="w-8 h-8 text-primary" />
                  <span className="text-sm text-muted-foreground">
                    {t("common.aria.loading")}
                  </span>
                </div>
              </div>
            )}
            <StepContent />
          </div>
        )}

        {showFooter && !summaryOnRight && (
          <div className="flex flex-col @xl/booking-container:flex-row items-center justify-between gap-4 border rounded-lg p-4 mt-6 summary-container">
            <CompactBookingSummary />
            <BookingNavButtons
              className={cn(
                "w-full @xl/booking-container:w-auto",
                !selectedAppointmentOption && "@xl/booking-container:w-full",
              )}
            />
          </div>
        )}
      </div>

      <BookingOtpDialog
        open={otpDialogOpen}
        onOpenChange={(open) => {
          if (open) otpVerifiedInDialogRef.current = false;
          setOtpDialogOpen(open);
          if (
            !open &&
            otpReturnStep === "packages" &&
            !otpVerifiedInDialogRef.current
          ) {
            setPackageBookingFlow(false);
          }
        }}
        fields={fields}
        hideContactFields={!packageVerifyFlow}
        existingCustomerOnly={packageVerifyFlow}
        description={
          packageVerifyFlow
            ? t("booking.package.verifyToUseCreditsDescription")
            : undefined
        }
        onVerified={async (result) => {
          otpVerifiedInDialogRef.current = true;
          if (otpReturnStep === "packages") {
            setPackageBookingFlow(true);
          }

          // Set fields before marking verified so contact updates don't clear OTP state.
          setFields({
            ...fields,
            name: result.name || fields.name,
            email: result.email || fields.email,
            phone: result.phone || fields.phone,
            smsConsent: result.smsConsent === true,
          });

          setOtpVerified(true);

          if (otpReturnStep === "packages" || otpReturnStep === "review") {
            await refreshBookingOptions?.();
            if (otpReturnStep === "packages") {
              setCurrentStep("option");
            }

            return;
          }

          const payment = await fetchPaymentInformation();
          setPaymentInformation(payment);
          if (!payment || payment.intent?.status === "paid") {
            onSubmit(payment?.intent?._id);
          } else {
            bookingApi.trackPaymentReached(payment.intent?.amount);
            setCurrentStep("payment");
          }
        }}
      />
    </div>
  );
};
