"use client";
import { bookingApi } from "@hacado/api-sdk/client/booking";
import {
  applyBookingLocks,
  GetAppointmentOptionsResponse,
} from "@hacado/types/booking";
import React from "react";
import { loadEditorBookingOptions } from "../../utils/fixtures";
import { FlowOrder } from "./context";
import { Schedule } from "./schedule";
import { useBookingSimulation } from "./simulation";

export type BookingProps = {
  successPage?: string | null;
  className?: string;
  scrollToTop?: boolean | null;
  hideTitle?: boolean | null;
  hideSteps?: boolean | null;
  summaryPosition?: "bottom" | "right" | null;
  flowOrder?: FlowOrder | null;
  dontAllowAnySpecialist?: boolean | null;
  lockServiceId?: string | null;
  lockMemberId?: string | null;
  lockPurchasePackageId?: string;
  lockCustomerPackageId?: string;
};

export const Booking: React.FC<
  BookingProps & {
    id?: string;
    isEditor?: boolean;
  } & React.HTMLAttributes<HTMLDivElement>
> = ({
  successPage,
  className,
  id,
  isEditor,
  scrollToTop,
  hideTitle,
  hideSteps,
  summaryPosition,
  flowOrder,
  dontAllowAnySpecialist,
  lockServiceId,
  lockMemberId,
  lockPurchasePackageId,
  lockCustomerPackageId,
  ...props
}) => {
  const simulation = useBookingSimulation();
  const [loadedResponse, setResponse] =
    React.useState<GetAppointmentOptionsResponse | null>(null);

  const response = simulation?.options ?? loadedResponse;
  const isPreview = !!simulation || !!isEditor;
  const serviceLock = simulation ? undefined : lockServiceId;
  const memberLock = simulation ? undefined : lockMemberId;

  const loadOptions = React.useCallback(async () => {
    const data = await bookingApi.getBookingOptions();
    setResponse(data);
  }, []);

  React.useEffect(() => {
    if (simulation) return;

    if (!isEditor) {
      void loadOptions();
      return;
    }

    let cancelled = false;

    void loadEditorBookingOptions()
      .then((data) => {
        if (!cancelled) setResponse(data);
      })
      .catch((error) => {
        console.error(error);
      });

    return () => {
      cancelled = true;
    };
  }, [isEditor, loadOptions, simulation]);

  const locked = React.useMemo(
    () =>
      applyBookingLocks(response?.options ?? [], response?.members ?? [], {
        lockServiceId: serviceLock,
        lockMemberId: memberLock,
      }),
    [response, serviceLock, memberLock],
  );

  const schedule = (
    <Schedule
      id={id}
      {...props}
      appointmentOptions={locked.options}
      areAppointmentOptionsLoading={!response}
      members={locked.members}
      flowOrder={flowOrder ?? "service-first"}
      dontAllowAnySpecialist={(dontAllowAnySpecialist ?? false) || !!memberLock}
      lockServiceId={serviceLock}
      lockMemberId={memberLock}
      successPage={successPage ?? undefined}
      fieldsSchema={response?.fieldsSchema ?? {}}
      showPromoCode={response?.showPromoCode ?? false}
      smsText={response?.smsText}
      catalog={response?.catalog}
      packages={response?.packages}
      requireCustomerOtp={response?.requireCustomerOtp}
      hasActiveCustomerPackages={response?.hasActiveCustomerPackages}
      lockPurchasePackageId={simulation ? undefined : lockPurchasePackageId}
      lockCustomerPackageId={simulation ? undefined : lockCustomerPackageId}
      refreshBookingOptions={isPreview ? undefined : loadOptions}
      isEditor={isPreview}
      simulatedConfirmation={simulation?.confirmation}
      simulatedPayment={simulation?.payment}
      className={className}
      scrollToTop={scrollToTop ?? false}
      hideTitle={hideTitle ?? false}
      hideSteps={hideSteps ?? false}
      summaryPosition={summaryPosition ?? "bottom"}
      bookingRestriction={response?.bookingRestriction}
    />
  );

  if (!simulation) return schedule;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <p className="mb-6 text-center text-sm text-muted-foreground">
        {simulation.notice}
      </p>
      {schedule}
    </div>
  );
};
