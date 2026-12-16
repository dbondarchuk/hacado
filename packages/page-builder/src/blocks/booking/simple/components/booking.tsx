"use client";
import { bookingApi } from "@hacado/api-sdk/client/booking";
import {
  applyBookingLocks,
  GetAppointmentOptionsResponse,
} from "@hacado/types/booking";
import { Skeleton } from "@hacado/ui/skeleton";
import React from "react";
import { loadEditorBookingOptions } from "../../utils/fixtures";
import { Appointments } from "./appointments";
import { BookingProps } from "./types";

export const Booking: React.FC<
  BookingProps & {
    id?: string;
    isEditor?: boolean;
  } & React.HTMLAttributes<HTMLDivElement>
> = ({
  successPage,
  flowOrder,
  dontAllowAnySpecialist,
  lockServiceId,
  lockMemberId,
  className,
  id,
  isEditor,
  ...props
}) => {
  const [response, setResponse] =
    React.useState<GetAppointmentOptionsResponse | null>(null);

  const loadOptions = React.useCallback(async () => {
    const data = await bookingApi.getBookingOptions();
    setResponse(data);
  }, []);

  React.useEffect(() => {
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
  }, [isEditor, loadOptions]);

  if (!response) {
    return (
      <div className={className} id={id} {...props}>
        <Skeleton className="w-full h-48" />
        <Skeleton className="w-full h-48" />
        <Skeleton className="w-full h-48" />
      </div>
    );
  }

  const locked = applyBookingLocks(response.options, response.members ?? [], {
    lockServiceId,
    lockMemberId,
  });

  return (
    <Appointments
      id={id}
      {...props}
      className={className}
      options={locked.options}
      members={locked.members}
      flowOrder={flowOrder ?? "service-first"}
      dontAllowAnySpecialist={dontAllowAnySpecialist || !!lockMemberId}
      lockServiceId={lockServiceId}
      lockMemberId={lockMemberId}
      successPage={successPage ?? undefined}
      fieldsSchema={response.fieldsSchema}
      showPromoCode={response.showPromoCode}
      smsText={response.smsText}
      bookingRestriction={response.bookingRestriction}
      catalog={response.catalog}
      packages={response.packages}
      requireCustomerOtp={response.requireCustomerOtp}
      hasActiveCustomerPackages={response.hasActiveCustomerPackages}
      refreshBookingOptions={isEditor ? undefined : loadOptions}
      isEditor={isEditor}
    />
  );
};
