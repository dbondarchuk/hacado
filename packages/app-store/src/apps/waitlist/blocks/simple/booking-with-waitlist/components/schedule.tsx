"use client";

import { appsApi } from "@hacado/api-sdk/client/apps";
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
  getActiveStaffForAssignments,
  isAddonAvailableForMember,
  isBookingLimitRestriction,
} from "@hacado/types/booking";
import { useTimeZone } from "@hacado/ui/context";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { DateTime as LuxonDateTime } from "luxon";
import { useRouter } from "next/navigation";
import React, { useCallback, useMemo } from "react";
import { BookingOtpDialog } from "../../../../components/booking-otp-dialog";
import { BookingRestrictionBanner } from "../../../../components/booking-restriction-banner";
import { demoAvailabilityByMember } from "../../../../components/fixtures";
import { WaitlistDate, WaitlistRequest } from "../../../../models/waitlist";
import type { WaitlistOfferPrefill } from "../../../../models/waitlist-offer";
import {
  WaitlistPublicKeys,
  WaitlistPublicNamespace,
  waitlistPublicNamespace,
} from "../../../../translations/types";
import {
  isWaitlistOfferSlotAvailable,
  waitlistOfferSlotToDateTime,
} from "../../../../waitlist-offer-prefill";
import {
  FlowOrder,
  ScheduleContext,
  ScheduleContextProps,
  StepType,
} from "./context";
import { StepCard } from "./step-card";

export type ScheduleProps = {
  appointmentOption: AppointmentChoice;
  goBack?: () => void;
  members: PublicStaffMember[];
  flowOrder: FlowOrder;
  dontAllowAnySpecialist?: boolean;
  /** Set when a specialist was already chosen before the service (specialist-first flow). */
  preselectedMemberId?: string | null;
  initialIsAnySpecialist?: boolean;
  successPage?: string;
  fieldsSchema: Record<string, FieldSchema>;
  showPromoCode?: boolean;
  smsText?: CustomerAppointmentTextOffer;
  bookingRestriction?: BookingRestriction;
  className?: string;
  id?: string;
  isEditor?: boolean;
  waitlistAppId?: string;
  isOnlyWaitlist: boolean;
  purchasePackageId?: string;
  customerPackageId?: string;
  isCustomerPackageLocked?: boolean;
  initialFields?: AppointmentFields;
  initialOtpVerified?: boolean;
  packages?: AppointmentPackage[];
  requireCustomerOtp?: boolean;
  waitlistOffer?: WaitlistOfferPrefill | null;
  waitlistToken?: string;
};

export const Schedule: React.FC<
  ScheduleProps & React.HTMLAttributes<HTMLDivElement>
> = ({
  appointmentOption,
  goBack,
  members,
  flowOrder,
  dontAllowAnySpecialist = false,
  preselectedMemberId,
  initialIsAnySpecialist = false,
  successPage,
  fieldsSchema,
  showPromoCode,
  smsText,
  bookingRestriction,
  className,
  id,
  isEditor,
  waitlistAppId,
  isOnlyWaitlist,
  purchasePackageId,
  customerPackageId,
  isCustomerPackageLocked,
  initialFields,
  initialOtpVerified,
  packages,
  requireCustomerOtp,
  waitlistOffer,
  waitlistToken,
  ...props
}) => {
  const i18n = useI18n("translation");
  const isBookingRestricted =
    !isOnlyWaitlist && isBookingLimitRestriction(bookingRestriction);

  const t = useI18n<WaitlistPublicNamespace, WaitlistPublicKeys>(
    waitlistPublicNamespace,
  );

  const timeZone = useTimeZone();

  const errors = React.useMemo(
    () => ({
      fetchTitle: i18n("booking.availability.fetchFailedTitle"),
      fetchDescription: i18n("booking.availability.fetchFailedDescription"),
      fetchPaymentInformationTitle: i18n(
        "booking.payment.informationFetchFailedTitle",
      ),
      fetchPaymentInformationDescription: i18n(
        "booking.payment.informationFetchFailedDescription",
      ),
      submitTitle: i18n("booking.submitEvent.failedTitle"),
      submitDescription: i18n("booking.submitEvent.failedDescription"),
      timeNotAvailableDescription: i18n(
        "booking.submitEvent.timeNotAvailableDescription",
      ),
      limitReachedTitle: i18n("booking.submitEvent.limitReachedTitle"),
      limitReachedDescription: i18n(
        "booking.submitEvent.limitReachedDescription",
      ),
      submitWaitlistTitle: t("block.errors.submit.title"),
      submitWaitlistDescription: t("block.errors.submit.description"),
    }),
    [i18n, t],
  );

  const topRef = React.createRef<HTMLDivElement>();

  const appointmentOptionDuration =
    appointmentOption.durationType === "fixed"
      ? appointmentOption.duration
      : appointmentOption.durationMin;

  const [duration, setDuration] = React.useState<number | undefined>(
    appointmentOptionDuration,
  );

  const [otpVerified, setOtpVerified] = React.useState(!!initialOtpVerified);
  const [otpDialogOpen, setOtpDialogOpen] = React.useState(false);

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

  const optionBasePrice =
    appointmentOption.durationType === "fixed"
      ? appointmentOption.price
      : appointmentOption.pricePerHour;

  const optionBaseDuration =
    appointmentOption.durationType === "fixed"
      ? appointmentOption.duration
      : undefined;

  const activeStaff = React.useMemo(
    () =>
      getActiveStaffForAssignments(
        appointmentOption.staff,
        members,
        optionBasePrice,
        optionBaseDuration,
      ),
    [appointmentOption.staff, members, optionBasePrice, optionBaseDuration],
  );

  const showSpecialistStep =
    activeStaff.length > 1 && !preselectedMemberId && !initialIsAnySpecialist;

  const [selectedMemberId, setSelectedMemberId] = React.useState<string | null>(
    preselectedMemberId ??
      (activeStaff.length === 1 ? activeStaff[0].member.id : null),
  );

  const [isAnySpecialist, setIsAnySpecialist] = React.useState(
    initialIsAnySpecialist,
  );

  const flexibleDurationMin =
    appointmentOption.durationType === "flexible"
      ? appointmentOption.durationMin
      : undefined;

  const fixedDuration =
    appointmentOption.durationType === "fixed"
      ? appointmentOption.duration
      : undefined;

  React.useEffect(() => {
    if (waitlistOffer) return;
    if (flexibleDurationMin == null) return;

    setDuration(flexibleDurationMin);
  }, [appointmentOption._id, flexibleDurationMin, setDuration, waitlistOffer]);

  React.useEffect(() => {
    if (waitlistOffer) return;
    if (appointmentOption.durationType !== "fixed") return;

    const selectedStaff = selectedMemberId
      ? activeStaff.find((s) => s.member.id === selectedMemberId)
      : undefined;

    setDuration(selectedStaff?.effectiveDuration ?? fixedDuration);
  }, [
    appointmentOption.durationType,
    fixedDuration,
    selectedMemberId,
    activeStaff,
    setDuration,
    waitlistOffer,
  ]);

  let initialStep: StepType = "duration";
  if (appointmentOption.durationType === "fixed" && showSpecialistStep) {
    initialStep = "specialist";
  } else if (
    appointmentOption.addons &&
    appointmentOption.addons.length &&
    !purchasePackageId &&
    !customerPackageId
  ) {
    initialStep = "addons";
  } else if (isOnlyWaitlist) {
    initialStep = "waitlist-form";
  } else if (appointmentOption.durationType === "fixed") {
    initialStep = "calendar";
  }

  const [step, setStep] = React.useState<StepType>(initialStep);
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

  const allFormFields = [...(appointmentOption.fields || []), ...addonsFields];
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
  const [fields, setFields] = React.useState<AppointmentFields>(
    initialFields ??
      waitlistOffer?.fields ?? {
        name: "",
        email: "",
        phone: "",
      },
  );

  React.useEffect(() => {
    if (!waitlistOffer) return;

    if (waitlistOffer.memberId) {
      setSelectedMemberId(waitlistOffer.memberId);
    }

    if (waitlistOffer.duration) {
      setDuration(waitlistOffer.duration);
    }

    setFields((current) => ({ ...current, ...waitlistOffer.fields }));
    const addons = appointmentOption.addons?.filter((addon) =>
      waitlistOffer.addonsIds?.includes(addon._id),
    );

    if (addons?.length) {
      setSelectedAddons(addons);
    }

    setDateTime(waitlistOfferSlotToDateTime(waitlistOffer.dateTime, timeZone));
  }, [
    waitlistOffer,
    appointmentOption._id,
    appointmentOption.addons,
    timeZone,
  ]);

  React.useEffect(() => {
    if (customerPackageId) return;

    setOtpVerified(false);
  }, [fields.email, fields.phone, customerPackageId]);

  const [isFormValid, setIsFormValid] = React.useState(false);
  const [confirmDuplicateAppointment, setConfirmDuplicateAppointment] =
    React.useState(false);

  const [waitlistTimes, setWaitlistTimes] = React.useState<{
    asSoonAsPossible: boolean;
    dates?: WaitlistDate[];
  }>({
    asSoonAsPossible: true,
    dates: [],
  });

  const getTotalDurationForMember = useCallback(
    (memberId: string | null) => {
      const selectedStaff = memberId
        ? activeStaff.find((s) => s.member.id === memberId)
        : undefined;

      let baseDuration =
        appointmentOption.durationType === "fixed"
          ? (selectedStaff?.effectiveDuration ?? appointmentOption.duration)
          : duration;

      if (!baseDuration) {
        baseDuration =
          appointmentOption.durationType === "fixed"
            ? appointmentOption.duration
            : appointmentOption.durationMin;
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
    },
    [appointmentOption, activeStaff, duration, selectedAddons],
  );

  const getTotalDuration = useCallback(
    () => getTotalDurationForMember(selectedMemberId),
    [getTotalDurationForMember, selectedMemberId],
  );

  const onWaitlistSubmit = useCallback(async () => {
    if (isEditor) {
      setStep("waitlist-confirmation");
      return;
    }

    if (!waitlistAppId) return;

    const totalDuration = getTotalDuration();
    if (!totalDuration || !selectedMemberId) return;

    setIsLoading(true);

    try {
      const waitlistBody: WaitlistRequest = {
        dates: waitlistTimes.asSoonAsPossible
          ? (undefined as any)
          : waitlistTimes.dates,
        asSoonAsPossible: waitlistTimes.asSoonAsPossible,
        email: fields.email,
        name: fields.name,
        phone: fields.phone,
        note: fields.note,
        ...(typeof fields.smsConsent === "boolean"
          ? { smsConsent: fields.smsConsent }
          : {}),
        optionId: appointmentOption._id,
        memberId: selectedMemberId,
        addonsIds: selectedAddons?.map((addon) => addon._id),
        duration: totalDuration,
      };

      await appsApi.callAppApi({
        appId: waitlistAppId,
        path: "waitlist",
        method: "POST",
        body: waitlistBody,
      });

      setStep("waitlist-confirmation");
    } catch (e) {
      toast.error(errors.submitWaitlistTitle, {
        description: errors.submitWaitlistDescription,
      });
    } finally {
      setIsLoading(false);
    }
  }, [
    isEditor,
    waitlistAppId,
    waitlistTimes,
    fields,
    appointmentOption,
    selectedAddons,
    selectedMemberId,
  ]);

  const getAppointmentRequest = useCallback(
    (paymentIntentIdOverride?: string): AppointmentRequest | null => {
      if (!dateTime || !duration) return null;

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
        serviceId: appointmentOption._id,
        memberId: selectedMemberId ?? undefined,
        addonsIds: selectedAddons?.map((addon) => addon._id),
        promoCode: promoCode?.code,
        paymentIntentId:
          paymentIntentIdOverride ?? paymentInformation?.intent?._id,
        giftCards: giftCards?.map((giftCard) => giftCard.code),
        purchasePackageId,
        customerPackageId,
        ...(typeof fields.smsConsent === "boolean"
          ? { smsConsent: fields.smsConsent }
          : {}),
        fields: Object.entries(fields)
          .filter(
            ([key, value]) =>
              key !== "smsConsent" && !((value as any) instanceof File),
          )
          .reduce(
            (obj, cur) => ({
              ...obj,
              [cur[0]]: cur[1],
            }),
            {} as AppointmentFields,
          ),
        data: waitlistToken ? { waitlistToken } : undefined,
      };
    },
    [
      dateTime,
      duration,
      appointmentOption,
      selectedAddons,
      selectedMemberId,
      promoCode,
      paymentInformation,
      purchasePackageId,
      customerPackageId,
      fields,
      waitlistToken,
    ],
  );

  const router = useRouter();

  const fetchAvailability = useCallback(
    async (memberIdOverride?: string | null) => {
      if (errors.fetchTitle === "booking.availability.fetchFailedTitle") return;

      const resolvedMemberId =
        memberIdOverride ??
        selectedMemberId ??
        preselectedMemberId ??
        (activeStaff.length === 1 ? activeStaff[0].member.id : null);

      if (resolvedMemberId && resolvedMemberId !== selectedMemberId) {
        setSelectedMemberId(resolvedMemberId);
      }

      // Keep multi-member fetch whenever Any is selected, even if a concrete
      // member was picked on the calendar (back→forward must show the picker again).
      const fetchMulti = isAnySpecialist && activeStaff.length > 1;

      setIsLoading(true);
      setAvailabilityByMember({});
      if (!waitlistOffer) {
        setDateTime(undefined);
      }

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

        const totalDuration = getTotalDurationForMember(resolvedMemberId);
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
        const slots = data[resolvedMemberId] ?? [];
        if (
          waitlistOffer &&
          !isWaitlistOfferSlotAvailable(slots, waitlistOffer.dateTime)
        ) {
          setDateTime(undefined);
        }
      } catch (e) {
        console.error(e);

        setAvailabilityByMember({});
        toast.error(errors.fetchTitle, {
          description: errors.fetchDescription,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [
      getTotalDurationForMember,
      errors.fetchTitle,
      errors.fetchDescription,
      selectedMemberId,
      preselectedMemberId,
      activeStaff,
      waitlistOffer,
      isAnySpecialist,
      selectedAddons,
      isEditor,
    ],
  );

  const checkDuplicateAppointments =
    useCallback(async (): Promise<CheckDuplicateAppointmentsResponse> => {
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
    }, [
      getAppointmentRequest,
      errors.fetchTitle,
      errors.fetchDescription,
      isEditor,
    ]);

  const applyGiftCards = useCallback(
    async (codes: string[], amount: number) => {
      if (isEditor) {
        const perCard = codes.length ? amount / codes.length : 0;
        const simulatedGiftCards = codes.map((code, index) => ({
          id: `demo-gift-card-${index + 1}`,
          code,
          appliedAmount: perCard,
          amountLeft: 0,
        }));

        setGiftCards(simulatedGiftCards);
        return simulatedGiftCards;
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
    },
    [isEditor],
  );

  React.useEffect(() => {
    if (initialStep === "calendar") {
      fetchAvailability();
    }
  }, [initialStep, i18n]);

  const fetchPaymentInformation = useCallback(
    async (tipAmount?: number): Promise<CollectPayment | null> => {
      if (isEditor) return null;

      const request = getAppointmentRequest();
      if (!request) throw new Error("Failed to build appointment request");

      const intentId = paymentInformation?.intent?._id;
      const body = {
        request,
        type: "deposit",
        ...(typeof tipAmount === "number" && tipAmount > 0
          ? { tipAmount }
          : {}),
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
    },
    [
      getAppointmentRequest,
      errors.fetchPaymentInformationTitle,
      errors.fetchPaymentInformationDescription,
      paymentInformation?.intent?._id,
      isEditor,
    ],
  );

  const onSubmit = useCallback(
    async (paymentIntentId?: string) => {
      if (isEditor) {
        setStep("confirmation");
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
          setStep("confirmation");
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
            setStep("calendar");
            await fetchAvailability();
          }

          return;
        }

        // Stay on payment when the intent is already paid so recovery UI can retry.
        if (step === "payment" && !paymentIntentId) {
          setStep("form");
        }

        toast.error(errors.submitTitle, {
          description: errors.submitDescription,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [
      getAppointmentRequest,
      errors.submitTitle,
      errors.submitDescription,
      errors.timeNotAvailableDescription,
      errors.limitReachedTitle,
      errors.limitReachedDescription,
      successPage,
      isEditor,
      isBookingRestricted,
      router,
      step,
      fields,
      fetchAvailability,
    ],
  );

  React.useEffect(() => {
    topRef?.current?.scrollIntoView();
  }, [step]);

  const contextValue: ScheduleContextProps = useMemo(
    () => ({
      selectedAddons,
      appointmentOption,
      members,
      flowOrder,
      dontAllowAnySpecialist,
      isAnySpecialist,
      setIsAnySpecialist,
      selectedMemberId,
      setSelectedMemberId,
      preselectedMemberId,
      activeStaff,
      showSpecialistStep,
      duration,
      setDiscount: setPromoCode,
      discount: promoCode,
      step,
      setStep,
      fetchAvailability,
      fields,
      setFields,
      onSubmit,
      setDateTime,
      setDuration,
      setSelectedAddons,
      dateTime,
      goBack,
      showPromoCode,
      smsText,
      formFields,
      availabilityByMember,
      isLoading,
      giftCards,
      setGiftCards,
      applyGiftCards,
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
      isFormValid,
      setIsFormValid,
      className,
      isEditor,
      isBookingRestricted,
      waitlistAppId,
      onWaitlistSubmit,
      waitlistTimes,
      setWaitlistTimes,
      isOnlyWaitlist,
      purchasePackageId,
      customerPackageId,
      isCustomerPackageLocked,
      packages,
      requireCustomerOtp,
      otpVerified,
      setOtpVerified,
      otpDialogOpen,
      setOtpDialogOpen,
    }),
    [
      selectedAddons,
      appointmentOption,
      members,
      flowOrder,
      dontAllowAnySpecialist,
      isAnySpecialist,
      setIsAnySpecialist,
      selectedMemberId,
      preselectedMemberId,
      activeStaff,
      showSpecialistStep,
      duration,
      setPromoCode,
      promoCode,
      step,
      setStep,
      fetchAvailability,
      fields,
      setFields,
      onSubmit,
      setDateTime,
      setDuration,
      setSelectedAddons,
      dateTime,
      goBack,
      showPromoCode,
      smsText,
      formFields,
      availabilityByMember,
      isLoading,
      giftCards,
      setGiftCards,
      applyGiftCards,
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
      isFormValid,
      setIsFormValid,
      className,
      isEditor,
      isBookingRestricted,
      waitlistAppId,
      onWaitlistSubmit,
      waitlistTimes,
      setWaitlistTimes,
      isOnlyWaitlist,
      purchasePackageId,
      customerPackageId,
      isCustomerPackageLocked,
      packages,
      requireCustomerOtp,
      otpVerified,
      otpDialogOpen,
    ],
  );

  return (
    <div className="relative" id={id} {...props}>
      <div ref={topRef} />
      <ScheduleContext.Provider value={contextValue}>
        {isBookingRestricted ? (
          <BookingRestrictionBanner className="mb-4" />
        ) : (
          <StepCard />
        )}
        <BookingOtpDialog
          open={otpDialogOpen}
          onOpenChange={setOtpDialogOpen}
          fields={fields}
          onVerified={async (result) => {
            setOtpVerified(true);
            setFields({
              ...fields,
              name: result.name || fields.name,
              email: result.email || fields.email,
              phone: result.phone || fields.phone,
              smsConsent: result.smsConsent === true,
            });

            const payment = await fetchPaymentInformation();
            setPaymentInformation(payment);

            if (!payment || payment.intent?.status === "paid") {
              onSubmit(payment?.intent?._id);
            } else {
              bookingApi.trackPaymentReached(payment.intent?.amount);
              setStep("payment");
            }
          }}
        />
      </ScheduleContext.Provider>

      {isLoading && (
        <div className="absolute top-0 left-0 right-0 bottom-0 flex justify-center items-center bg-white opacity-50">
          <div role="status">
            <Spinner className="w-20 h-20" />
            <span className="sr-only">Please wait...</span>
          </div>
        </div>
      )}
    </div>
  );
};
