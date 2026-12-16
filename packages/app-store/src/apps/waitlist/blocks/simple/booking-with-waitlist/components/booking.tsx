"use client";
import { bookingApi } from "@hacado/api-sdk/client/booking";
import { useI18n } from "@hacado/i18n/client";
import {
  applyBookingLocks,
  GetAppointmentOptionsResponse,
} from "@hacado/types/booking";
import { Skeleton } from "@hacado/ui/skeleton";
import React from "react";
import { loadEditorBookingOptions } from "../../../../components/fixtures";
import {
  WaitlistPublicKeys,
  WaitlistPublicNamespace,
  waitlistPublicNamespace,
} from "../../../../translations/types";
import { Appointments } from "./appointments";
import { BookingWithWaitlistProps } from "./types";

export const BookingWithWaitlist: React.FC<
  BookingWithWaitlistProps & {
    id?: string;
    isEditor?: boolean;
    appId?: string;
    isOnlyWaitlist?: boolean;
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
  appId,
  isOnlyWaitlist,
  ...props
}) => {
  const [response, setResponse] =
    React.useState<GetAppointmentOptionsResponse | null>(null);

  const t = useI18n<WaitlistPublicNamespace, WaitlistPublicKeys>(
    waitlistPublicNamespace,
  );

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

  if (!appId && isOnlyWaitlist) {
    return (
      <div className={className} id={id} {...props}>
        <h2 className="text-lg font-bold">
          {t("errors.waitlistAppNotConfigured.title")}
        </h2>
        <p className="text-sm text-gray-500">
          {t("errors.waitlistAppNotConfigured.description")}
        </p>
      </div>
    );
  }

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
      isEditor={isEditor}
      appId={appId}
      isOnlyWaitlist={isOnlyWaitlist ?? false}
      requireCustomerOtp={response.requireCustomerOtp}
      hasActiveCustomerPackages={response.hasActiveCustomerPackages}
      refreshBookingOptions={isEditor ? undefined : loadOptions}
    />
  );
};
