"use client";

import { availabilityApi } from "@hacado/api-sdk/client/availability";
import { bookingApi } from "@hacado/api-sdk/client/booking";
import { handleBookingSubmitError } from "@hacado/api-sdk/client/booking-submit-error";
import { giftCardsApi } from "@hacado/api-sdk/client/gift-cards";
import { paymentsApi } from "@hacado/api-sdk/client/payments";
import { useI18n } from "@hacado/i18n/client";
import type { CustomerAppointmentTextOffer } from "@hacado/types/apps";
import type {
  ApplyGiftCardsSuccessResponse,
  AppointmentAddon,
  AppointmentChoice,
  AppointmentFields,
  AppointmentPackage,
  AppointmentRequest,
  CollectPayment,
  CreateOrUpdatePaymentIntentRequest,
  DateTime,
  FieldSchema,
  PublicStaffMember,
} from "@hacado/types/booking";
import {
  ApplyDiscountResponse,
  AvailabilityByMember,
  BookingRestriction,
  CheckDuplicateAppointmentsResponse,
  effectiveAddonDuration,
  getActiveStaffAcrossAssignments,
  getActiveStaffForAssignments,
  isAddonAvailableForMember,
  isBookingLimitRestriction,
} from "@hacado/types/booking";
import type { BookingCatalogNode } from "@hacado/types/configuration/booking";
import { useTimeZone } from "@hacado/ui/context";
import { toast } from "@hacado/ui/sonner";
import { DateTime as LuxonDateTime } from "luxon";
import { useRouter } from "next/navigation";
import React from "react";
import { demoAvailabilityByMember } from "../../utils/fixtures";
import { FlowOrder, ScheduleContext, StepType } from "./context";
import { BookingLayout } from "./layout";
import type { SimulatedPayment } from "./simulation";
import { getInitialBookingStep } from "./steps";

export type ScheduleProps = {
  appointmentOptions: AppointmentChoice[];
  areAppointmentOptionsLoading: boolean;
  members: PublicStaffMember[];
  flowOrder: FlowOrder;
  dontAllowAnySpecialist?: boolean;
  successPage?: string;
  fieldsSchema: Record<string, FieldSchema>;
  showPromoCode?: boolean;
  smsText?: CustomerAppointmentTextOffer;
  className?: string;
  id?: string;
  isEditor?: boolean;
  simulatedConfirmation?: { title: string; description: string };
  simulatedPayment?: SimulatedPayment;
  scrollToTop?: boolean;
  hideTitle?: boolean;
  hideSteps?: boolean;
  summaryPosition?: "bottom" | "right";
  bookingRestriction?: BookingRestriction;
  catalog?: BookingCatalogNode[];
  packages?: AppointmentPackage[];
  requireCustomerOtp?: boolean;
  hasActiveCustomerPackages?: boolean;
  lockPurchasePackageId?: string;
  lockCustomerPackageId?: string;
  lockServiceId?: string | null;
  lockMemberId?: string | null;
  refreshBookingOptions?: () => Promise<void>;
};

export const Schedule: React.FC<
  ScheduleProps & React.HTMLAttributes<HTMLDivElement>
> = ({
  appointmentOptions,
  areAppointmentOptionsLoading,
  members,
  flowOrder,
  dontAllowAnySpecialist = false,
  successPage,
  fieldsSchema,
  showPromoCode,
  smsText,
  className,
  id,
  isEditor,
  simulatedConfirmation,
  simulatedPayment,
  scrollToTop,
  hideTitle,
  hideSteps,
  summaryPosition = "bottom",
  bookingRestriction,
  catalog,
  packages,
  requireCustomerOtp,
  hasActiveCustomerPackages,
  lockPurchasePackageId,
  lockCustomerPackageId,
  lockServiceId,
  lockMemberId,
  refreshBookingOptions,
  ...props
}) => {
  const t = useI18n("translation");
  const isBookingRestricted = isBookingLimitRestriction(bookingRestriction);

  const staffAcrossOptions = React.useMemo(
    () =>
      getActiveStaffAcrossAssignments(
        appointmentOptions.map((o) => o.staff),
        members,
      ),
    [appointmentOptions, members],
  );

  const isSpecialistFirst =
    flowOrder === "specialist-first" && staffAcrossOptions.length > 0;

  const timeZone = useTimeZone();

  const errors = React.useMemo(
    () => ({
      fetchTitle: t("booking.availability.fetchFailedTitle"),
      fetchDescription: t("booking.availability.fetchFailedDescription"),
      fetchPaymentInformationTitle: t(
        "booking.payment.informationFetchFailedTitle",
      ),
      fetchPaymentInformationDescription: t(
        "booking.payment.informationFetchFailedDescription",
      ),
      submitTitle: t("booking.submitEvent.failedTitle"),
      submitDescription: t("booking.submitEvent.failedDescription"),
      timeNotAvailableDescription: t(
        "booking.submitEvent.timeNotAvailableDescription",
      ),
      limitReachedTitle: t("booking.submitEvent.limitReachedTitle"),
      limitReachedDescription: t("booking.submitEvent.limitReachedDescription"),
    }),
    [t],
  );

  const [selectedAppointmentOption, setSelectedAppointmentOption] =
    React.useState<AppointmentChoice | undefined>(() =>
      lockServiceId
        ? appointmentOptions.find((option) => option._id === lockServiceId)
        : undefined,
    );

  const appointmentOptionDuration =
    selectedAppointmentOption?.durationType === "fixed"
      ? selectedAppointmentOption?.duration
      : selectedAppointmentOption?.durationMin;

  const [duration, setDuration] = React.useState<number | undefined>(
    appointmentOptionDuration,
  );

  const optionBasePrice =
    selectedAppointmentOption?.durationType === "fixed"
      ? selectedAppointmentOption?.price
      : selectedAppointmentOption?.pricePerHour;

  const optionBaseDuration =
    selectedAppointmentOption?.durationType === "fixed"
      ? selectedAppointmentOption?.duration
      : undefined;

  const activeStaff = React.useMemo(
    () =>
      getActiveStaffForAssignments(
        selectedAppointmentOption?.staff,
        members,
        optionBasePrice,
        optionBaseDuration,
      ),
    [
      selectedAppointmentOption?.staff,
      members,
      optionBasePrice,
      optionBaseDuration,
    ],
  );

  const [isBookingConfirmed, setIsBookingConfirmed] = React.useState(false);

  const [closestDuplicateAppointment, _setClosestDuplicateAppointment] =
    React.useState<LuxonDateTime | undefined>(undefined);

  const setClosestDuplicateAppointment = React.useCallback(
    (closestAppointment?: Date) => {
      _setClosestDuplicateAppointment(
        closestAppointment
          ? LuxonDateTime.fromJSDate(closestAppointment).setZone(timeZone)
          : undefined,
      );
    },
    [timeZone],
  );

  const [
    duplicateAppointmentDoNotAllowScheduling,
    setDuplicateAppointmentDoNotAllowScheduling,
  ] = React.useState<boolean | undefined>(undefined);

  const [promoCode, setPromoCode] = React.useState<ApplyDiscountResponse>();
  const [giftCards, setGiftCards] = React.useState<
    ApplyGiftCardsSuccessResponse["giftCards"]
  >([]);

  const [paymentInformation, setPaymentInformation] =
    React.useState<CollectPayment | null>();

  const [selectedMemberId, setSelectedMemberId] = React.useState<string | null>(
    lockMemberId ?? null,
  );

  const [isAnySpecialist, setIsAnySpecialist] = React.useState(false);

  React.useEffect(() => {
    if (!selectedAppointmentOption) return;
    if (selectedAppointmentOption.durationType !== "flexible") return;

    setDuration(selectedAppointmentOption.durationMin);
  }, [selectedAppointmentOption?._id, setDuration]);

  React.useEffect(() => {
    if (!selectedAppointmentOption) {
      setDuration(undefined);
      return;
    }

    const selectedStaff = selectedMemberId
      ? activeStaff.find((s) => s.member.id === selectedMemberId)
      : undefined;

    if (selectedAppointmentOption.durationType === "fixed") {
      setDuration(
        selectedStaff?.effectiveDuration ?? selectedAppointmentOption.duration,
      );
    }
  }, [selectedAppointmentOption, selectedMemberId, activeStaff, setDuration]);

  const [catalogPath, setCatalogPath] = React.useState<string[]>([]);
  const [purchasePackageId, setPurchasePackageId] = React.useState<
    string | undefined
  >(lockPurchasePackageId);

  const [customerPackageId, setCustomerPackageId] = React.useState<
    string | undefined
  >(lockCustomerPackageId);

  const [packageBookingFlow, setPackageBookingFlow] = React.useState(
    !!lockCustomerPackageId,
  );

  const [otpVerified, setOtpVerified] = React.useState(false);
  const [otpReturnStep, setOtpReturnStep] = React.useState<
    "packages" | "review" | "payment"
  >("payment");

  const [otpDialogOpen, setOtpDialogOpen] = React.useState(false);

  const initialStep: StepType = getInitialBookingStep({
    flowOrder,
    lockServiceId,
    lockMemberId,
    lockCustomerPackageId,
    selectedOption: lockServiceId
      ? appointmentOptions.find((option) => option._id === lockServiceId)
      : undefined,
    activeStaffCount: getActiveStaffForAssignments(
      (lockServiceId
        ? appointmentOptions.find((option) => option._id === lockServiceId)
        : undefined
      )?.staff,
      members,
      undefined,
      undefined,
    ).length,
  });

  const [currentStep, setCurrentStep] = React.useState<StepType>(initialStep);
  const locksKey = `${lockServiceId ?? ""}:${lockMemberId ?? ""}`;
  const appliedLocksKey = React.useRef<string | null>(null);
  const suppressNextScrollRef = React.useRef(false);

  React.useEffect(() => {
    if (appliedLocksKey.current === locksKey) return;

    if (!lockServiceId && !lockMemberId) {
      if (isEditor && appliedLocksKey.current) {
        setSelectedAppointmentOption(undefined);
        setSelectedMemberId(null);
        suppressNextScrollRef.current = true;
        setCurrentStep(
          getInitialBookingStep({
            flowOrder,
            lockCustomerPackageId,
            activeStaffCount: 0,
          }),
        );
      }

      appliedLocksKey.current = locksKey;
      return;
    }

    if (areAppointmentOptionsLoading) return;

    const option = lockServiceId
      ? appointmentOptions.find((item) => item._id === lockServiceId)
      : undefined;

    if (option) setSelectedAppointmentOption(option);
    if (lockMemberId) setSelectedMemberId(lockMemberId);

    const nextStep = getInitialBookingStep({
      flowOrder,
      lockServiceId,
      lockMemberId,
      lockCustomerPackageId,
      selectedOption: option,
      activeStaffCount: getActiveStaffForAssignments(
        option?.staff,
        members,
        undefined,
        undefined,
      ).length,
    });

    if (nextStep !== currentStep) {
      suppressNextScrollRef.current = true;
      setCurrentStep(nextStep);
    }

    appliedLocksKey.current = locksKey;
  }, [
    locksKey,
    isEditor,
    areAppointmentOptionsLoading,
    appointmentOptions,
    lockServiceId,
    lockMemberId,
    lockCustomerPackageId,
    flowOrder,
    members,
    currentStep,
  ]);

  const [dateTime, setDateTime] = React.useState<DateTime | undefined>(
    undefined,
  );

  const [selectedAddons, setSelectedAddons] = React.useState<
    AppointmentAddon[]
  >([]);

  React.useEffect(() => {
    if (!selectedAddons.length || !selectedMemberId) return;

    const filtered = selectedAddons.filter((addon) =>
      isAddonAvailableForMember(addon.staff, selectedMemberId),
    );

    if (filtered.length !== selectedAddons.length) {
      setSelectedAddons(filtered);
    }
    // Only re-filter when the selected specialist changes.
  }, [selectedMemberId]);

  const addonsFields =
    selectedAddons?.flatMap((addon) => addon.fields || []) || [];

  const allFormFields = [
    ...(selectedAppointmentOption?.fields || []),
    ...addonsFields,
  ];

  const fieldsIdsRequired = [...allFormFields].reduce(
    (map, field) => ({
      ...map,
      [field.id]: !!map[field.id] || !!field.required,
    }),
    {} as Record<string, boolean>,
  );

  const formFields = Object.entries(fieldsIdsRequired)
    .filter(([id]) => !!fieldsSchema[id])
    .map(([id, required]) => ({
      ...fieldsSchema[id],
      required: !!fieldsSchema[id].required || required,
    }));

  const [availabilityByMember, setAvailabilityByMember] =
    React.useState<AvailabilityByMember>({});

  const [isLoading, setIsLoading] = React.useState(false);
  const [fields, setFields] = React.useState<AppointmentFields>({
    name: "",
    email: "",
    phone: "",
  });

  React.useEffect(() => {
    // Package verify fills email/phone after OTP; don't clear verification for that path.
    if (packageBookingFlow) return;

    setOtpVerified(false);
  }, [fields.email, fields.phone, packageBookingFlow]);

  const [isFormValid, setIsFormValid] = React.useState(false);
  const [confirmDuplicateAppointment, setConfirmDuplicateAppointment] =
    React.useState(false);

  const router = useRouter();

  const getTotalDurationForMember = (memberId: string | null) => {
    if (!selectedAppointmentOption) return undefined;

    const selectedStaff = memberId
      ? activeStaff.find((s) => s.member.id === memberId)
      : undefined;

    let baseDuration =
      selectedAppointmentOption.durationType === "fixed"
        ? (selectedStaff?.effectiveDuration ??
          selectedAppointmentOption.duration)
        : duration;

    if (!baseDuration) {
      baseDuration =
        selectedAppointmentOption.durationType === "fixed"
          ? selectedAppointmentOption.duration
          : selectedAppointmentOption.durationMin;
    }

    if (!baseDuration) return undefined;

    const addonsDuration = (selectedAddons || []).reduce((sum, addon) => {
      if (!isAddonAvailableForMember(addon.staff, memberId)) return sum;

      return (
        sum +
        (effectiveAddonDuration(addon.duration, addon.staff, memberId) || 0)
      );
    }, 0);

    return baseDuration + addonsDuration;
  };

  const getTotalDuration = () => getTotalDurationForMember(selectedMemberId);

  const fetchAvailability = async (
    memberIdOverride?: string | null,
    durationOverride?: number,
  ) => {
    if (errors.fetchTitle === "booking.availability.fetchFailedTitle") return;

    const resolvedMemberId =
      memberIdOverride ??
      selectedMemberId ??
      (activeStaff.length === 1 ? activeStaff[0].member.id : null);

    if (resolvedMemberId && resolvedMemberId !== selectedMemberId) {
      setSelectedMemberId(resolvedMemberId);
    }

    // Keep multi-member fetch whenever Any is selected, even if a concrete
    // member was picked on the calendar (back→forward must show the picker again).
    const fetchMulti = isAnySpecialist && activeStaff.length > 1;

    setIsLoading(true);
    setAvailabilityByMember({});
    setDateTime(undefined);

    try {
      if (fetchMulti) {
        const requests = activeStaff
          .map((staff) => {
            const memberId = staff.member.id;
            const canFulfillAddons = (selectedAddons || []).every((addon) =>
              isAddonAvailableForMember(addon.staff, memberId),
            );

            if (!canFulfillAddons) return null;

            const memberDuration = getTotalDurationForMember(memberId);

            if (!memberDuration) return null;

            return { memberId, duration: memberDuration };
          })
          .filter((r): r is { memberId: string; duration: number } => !!r);

        if (!requests.length) {
          setAvailabilityByMember({});
          return;
        }

        if (isEditor) {
          setAvailabilityByMember(
            demoAvailabilityByMember(requests.map((r) => r.memberId)),
          );

          return;
        }

        const data = await availabilityApi.getAvailability({
          memberIds: requests.map((r) => r.memberId),
          durations: requests.map((r) => r.duration),
        });

        setAvailabilityByMember(data);
        return;
      }

      const totalDuration =
        durationOverride ?? getTotalDurationForMember(resolvedMemberId);

      if (!totalDuration || !resolvedMemberId) return;

      if (isEditor) {
        setAvailabilityByMember(demoAvailabilityByMember([resolvedMemberId]));
        return;
      }

      const data = await availabilityApi.getAvailability({
        memberIds: [resolvedMemberId],
        durations: [totalDuration],
      });

      setAvailabilityByMember(data);
    } catch (e) {
      console.error(e);

      setAvailabilityByMember({});
      toast.error(errors.fetchTitle, {
        description: errors.fetchDescription,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const checkDuplicateAppointments =
    async (): Promise<CheckDuplicateAppointmentsResponse> => {
      if (isEditor) {
        return {
          hasDuplicateAppointments: false,
          doNotAllowScheduling: false,
        };
      }

      const request = getAppointmentRequest();
      if (!request) throw new Error("Failed to build appointment request");

      setIsLoading(true);

      try {
        const data = await bookingApi.checkDuplicateAppointments(request);

        return data;
      } catch (e) {
        console.error(e);
        toast.error(errors.fetchTitle, {
          description: errors.fetchDescription,
        });

        throw e;
      } finally {
        setIsLoading(false);
      }
    };

  const applyGiftCards = async (codes: string[], amount: number) => {
    if (isEditor) {
      const perCard = codes.length ? amount / codes.length : 0;
      const giftCards = codes.map((code, index) => ({
        id: `demo-gift-card-${index + 1}`,
        code,
        appliedAmount: perCard,
        amountLeft: 0,
      }));

      setGiftCards(giftCards);
      return giftCards;
    }

    try {
      const data = await giftCardsApi.applyGiftCards({
        codes,
        amount,
      });

      if (data.success) {
        setGiftCards(data.giftCards);
        return data.giftCards;
      }

      throw new Error(data.error);
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  const getAppointmentRequest = (
    paymentIntentIdOverride?: string,
  ): AppointmentRequest | null => {
    if (!dateTime || !duration || !selectedAppointmentOption?._id) return null;

    return {
      dateTime: LuxonDateTime.fromObject(
        {
          year: dateTime.date.getFullYear(),
          month: dateTime.date.getMonth() + 1,
          day: dateTime.date.getDate(),
          hour: dateTime.time.hour,
          minute: dateTime.time.minute,
          second: 0,
        },
        { zone: dateTime.timeZone },
      )
        .toUTC()
        .toJSDate(),
      timeZone: dateTime.timeZone,
      duration: duration,
      serviceId: selectedAppointmentOption._id,
      memberId: selectedMemberId ?? undefined,
      addonsIds: selectedAddons?.map((addon) => addon._id),
      promoCode: promoCode?.code,
      paymentIntentId:
        paymentIntentIdOverride ?? paymentInformation?.intent?._id,
      giftCards: giftCards?.map((giftCard) => giftCard.code),
      customerPackageId,
      purchasePackageId,
      ...(typeof fields.smsConsent === "boolean"
        ? { smsConsent: fields.smsConsent }
        : {}),
      fields: Object.entries(fields)
        .filter(([key]) => key !== "smsConsent")
        .filter(([_, value]) => !((value as any) instanceof File))
        .reduce(
          (obj, cur) => ({
            ...obj,
            [cur[0]]: cur[1],
          }),
          {} as AppointmentFields,
        ),
    };
  };

  // React.useEffect(() => {
  //   if (initialStep === "calendar") {
  //     fetchAvailability();
  //   }
  // }, [initialStep, i18n]);

  const didFetchInitialAvailability = React.useRef(false);
  React.useEffect(() => {
    if (didFetchInitialAvailability.current) return;
    if (currentStep !== "calendar") return;
    if (!selectedAppointmentOption) return;

    const memberId =
      selectedMemberId ??
      (activeStaff.length === 1 ? activeStaff[0].member.id : null);

    if (!memberId && !(isAnySpecialist && activeStaff.length > 1)) return;

    didFetchInitialAvailability.current = true;
    void fetchAvailability(memberId);
  }, [
    currentStep,
    selectedAppointmentOption,
    selectedMemberId,
    activeStaff,
    isAnySpecialist,
  ]);

  const handleNewBooking = () => {
    const option = lockServiceId
      ? appointmentOptions.find((item) => item._id === lockServiceId)
      : undefined;

    setCurrentStep(
      getInitialBookingStep({
        flowOrder,
        lockServiceId,
        lockMemberId,
        lockCustomerPackageId,
        selectedOption: option,
        activeStaffCount: getActiveStaffForAssignments(
          option?.staff,
          members,
          undefined,
          undefined,
        ).length,
      }),
    );

    setSelectedAppointmentOption(option);
    setSelectedMemberId(lockMemberId ?? null);
    setIsAnySpecialist(false);
    didFetchInitialAvailability.current = false;
    setSelectedAddons([]);
    setDuration(undefined);
    setDateTime(undefined);
    setAvailabilityByMember({});
    setIsBookingConfirmed(false);
    setClosestDuplicateAppointment(undefined);
    setDuplicateAppointmentDoNotAllowScheduling(undefined);
    setConfirmDuplicateAppointment(false);
    setPromoCode(undefined);
    setGiftCards([]);
    setPaymentInformation(null);
    setIsFormValid(false);
    setFields({
      name: fields.name || "",
      email: fields.email || "",
      phone: fields.phone || "",
      ...(typeof fields.smsConsent === "boolean"
        ? { smsConsent: fields.smsConsent }
        : {}),
    });
  };

  const fetchPaymentInformation = async (
    tipAmount?: number,
  ): Promise<CollectPayment | null> => {
    if (isEditor) return null;

    const request = getAppointmentRequest();
    if (!request) throw new Error("Failed to build appointment request");

    const intentId = paymentInformation?.intent?._id;
    const body = {
      request,
      type: "deposit",
      ...(typeof tipAmount === "number" && tipAmount > 0 ? { tipAmount } : {}),
    } satisfies CreateOrUpdatePaymentIntentRequest;

    try {
      setIsLoading(true);
      const data = await (intentId
        ? paymentsApi.updatePaymentIntent(intentId, body)
        : paymentsApi.createPaymentIntent(body));

      return data;
    } catch (e) {
      toast.error(errors.fetchPaymentInformationTitle, {
        description: errors.fetchPaymentInformationDescription,
      });

      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (paymentIntentId?: string) => {
    if (isEditor) {
      setIsBookingConfirmed(true);
      return;
    }

    if (isBookingRestricted) {
      toast.error(errors.limitReachedTitle, {
        description: errors.limitReachedDescription,
      });

      return;
    }

    setIsLoading(true);

    try {
      const eventBody = getAppointmentRequest(paymentIntentId);
      if (!eventBody) return;

      const files = Object.fromEntries(
        Object.entries(fields).filter(
          ([_, value]) => (value as any) instanceof File,
        ),
      );

      const { id } = await bookingApi.createAppointment(eventBody, files);

      if (successPage) {
        const expireDate = LuxonDateTime.now().plus({ minutes: 1 });

        document.cookie = `appointment_id=${encodeURIComponent(
          id,
        )}; expires=${expireDate.toJSDate().toUTCString()};`;

        router.push(successPage);
      } else {
        setIsBookingConfirmed(true);
      }
    } catch (e: any) {
      const { handled, kind } = await handleBookingSubmitError(
        e,
        errors,
        (title, description) => {
          toast.error(title, { description });
        },
      );

      if (handled) {
        if (kind === "time_not_available") {
          setDateTime(undefined);
          setCurrentStep("calendar");
          await fetchAvailability();
        }

        return;
      }

      // Stay on payment when the intent is already paid so recovery UI can retry.
      if (currentStep === "payment" && !paymentIntentId) {
        setCurrentStep("form");
      }

      toast.error(errors.submitTitle, {
        description: errors.submitDescription,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScheduleContext.Provider
      value={{
        appointmentOptions,
        areAppointmentOptionsLoading,
        members,
        flowOrder,
        dontAllowAnySpecialist,
        lockServiceId,
        lockMemberId,
        isAnySpecialist,
        setIsAnySpecialist,
        selectedMemberId,
        setSelectedMemberId,
        activeStaff,
        isLoading,
        setIsLoading,
        isBookingConfirmed,
        selectedAddons,
        selectedAppointmentOption,
        setSelectedAppointmentOption,
        duration,
        setDiscount: setPromoCode,
        discount: promoCode,
        currentStep,
        setCurrentStep,
        fetchAvailability,
        fields,
        setFields,
        onSubmit,
        setDateTime,
        setDuration,
        setSelectedAddons,
        dateTime,
        showPromoCode,
        smsText,
        formFields,
        availabilityByMember,
        paymentInformation,
        setPaymentInformation,
        fetchPaymentInformation,
        checkDuplicateAppointments,
        confirmDuplicateAppointment,
        setConfirmDuplicateAppointment,
        closestDuplicateAppointment,
        setClosestDuplicateAppointment,
        duplicateAppointmentDoNotAllowScheduling,
        setDuplicateAppointmentDoNotAllowScheduling,
        giftCards,
        setGiftCards,
        applyGiftCards,
        isFormValid,
        setIsFormValid,
        isEditor,
        isSimulation: !!isEditor && !!simulatedConfirmation,
        simulatedPayment:
          isEditor && simulatedConfirmation ? simulatedPayment : undefined,
        isBookingRestricted,
        handleNewBooking,
        catalog,
        catalogPath,
        setCatalogPath,
        packages,
        purchasePackageId,
        setPurchasePackageId,
        customerPackageId,
        setCustomerPackageId,
        packageBookingFlow,
        setPackageBookingFlow,
        isCustomerPackageLocked: packageBookingFlow && !!customerPackageId,
        requireCustomerOtp,
        hasActiveCustomerPackages:
          !!hasActiveCustomerPackages && !lockServiceId,
        otpVerified,
        setOtpVerified,
        otpReturnStep,
        setOtpReturnStep,
        otpDialogOpen,
        setOtpDialogOpen,
        refreshBookingOptions,
      }}
    >
      <BookingLayout
        simulatedConfirmation={isEditor ? simulatedConfirmation : undefined}
        scrollToTop={scrollToTop}
        hideTitle={hideTitle}
        hideSteps={hideSteps}
        summaryPosition={summaryPosition}
        suppressNextScrollRef={suppressNextScrollRef}
        className={className}
        {...props}
      />
    </ScheduleContext.Provider>
  );
};
