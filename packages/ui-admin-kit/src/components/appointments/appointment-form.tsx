"use client";

import type { AvoContext, AvoProposal } from "@hacado/ai-avo/contracts";
import { appointmentsApi } from "@hacado/api-sdk/admin/appointments";
import { fallbackLanguage, useI18n } from "@hacado/i18n/client";
import { CustomerAppointmentTextOffer } from "@hacado/types/apps";
import {
  Appointment,
  AppointmentAddon,
  AppointmentChoice,
  AppointmentEventRequest,
  AppointmentFields,
  CalendarEvent,
  CustomerPackage,
  Discount,
  effectiveAddonDuration,
  effectiveAddonPrice,
  effectiveStaffDuration,
  effectiveStaffPrice,
  Field,
  getFields,
  getUnassignedMemberIssues,
  isMemberAssignedToOption,
  WithLabelFieldData,
} from "@hacado/types/booking";
import { Customer, CustomerListModel } from "@hacado/types/customers";
import { OrganizationMember } from "@hacado/types/users";
import {
  asOptinalNumberField,
  Prettify,
  zNonEmptyString,
} from "@hacado/types/utils";
import { CustomerPackageSelector } from "@hacado/ui-admin/customer-package-selector";
import { CustomerSelector } from "@hacado/ui-admin/customer-selector";
import { MemberSelector } from "@hacado/ui-admin/member-selector";
import { PromoCodeSelector } from "@hacado/ui-admin/promo-code-selector";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@hacado/ui/alert-dialog";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { cn } from "@hacado/ui/cn";
import { Combobox } from "@hacado/ui/combobox";
import {
  useCurrencyFormat,
  useCurrencySymbol,
  useTimeZone,
} from "@hacado/ui/context";
import { DurationInput } from "@hacado/ui/duration-input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormLabelWithRequiredIndicator,
  FormMessage,
} from "@hacado/ui/form";
import { fieldSchemaMapper, fieldsComponentMap } from "@hacado/ui/forms";
import { use12HourFormat } from "@hacado/ui/hooks";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import { MultiSelect } from "@hacado/ui/multi-select";
import { appointmentSmsConsentKind } from "@hacado/ui/sms-consent-choice";
import { toastPromise } from "@hacado/ui/sonner";
import { Textarea } from "@hacado/ui/textarea";
import { DateTimePicker } from "@hacado/ui/time-picker";
import { formatAmount, getDiscountAmount } from "@hacado/utils/currency";
import { normalizeToE164 } from "@hacado/utils/phone";
import { durationToTime } from "@hacado/utils/time";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, DollarSign, X } from "lucide-react";
import { DateTime } from "luxon";
import { usePathname, useRouter } from "next/navigation";
import React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  requestRegisterAvoSurface,
  requestUnregisterAvoSurface,
  subscribeAvoFormFill,
} from "../ai";
import {
  SmsConsentAttest,
  useCustomerPhoneSmsConsent,
} from "../sms-consent-attest";
import { AppointmentCalendar } from "./appointment-calendar";
import { appointmentSelectionDuration } from "./appointment-duration";
import {
  isSubscriptionPastDueError,
  SubscriptionPastDueDialog,
} from "./subscription-past-due-dialog";
import { SuggestedAppointmentTimes } from "./suggested-times";

const AVO_APPOINTMENT_SURFACE = "appointment";

function applyAppointmentProposalToForm(
  setValue: (name: string, value: unknown, options?: object) => void,
  proposal: AvoProposal,
) {
  if (proposal.kind !== "appointment") return;

  const record = proposal.payload as Record<string, unknown>;
  if (!record || typeof record !== "object") return;

  const serviceId =
    typeof record.serviceId === "string"
      ? record.serviceId
      : typeof record.option === "string"
        ? record.option
        : undefined;

  if (serviceId) {
    setValue("option", serviceId, { shouldDirty: true, shouldValidate: true });
  }

  if (typeof record.customerId === "string") {
    setValue("customerId", record.customerId, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (typeof record.memberId === "string") {
    setValue("memberId", record.memberId, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (typeof record.note === "string") {
    setValue("note", record.note, { shouldDirty: true, shouldValidate: true });
  }

  if (typeof record.totalDuration === "number") {
    setValue("totalDuration", record.totalDuration, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (typeof record.totalPrice === "number") {
    setValue("totalPrice", record.totalPrice, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  const promo =
    typeof record.promoCode === "string"
      ? record.promoCode
      : typeof (record.discount as { code?: string } | undefined)?.code ===
          "string"
        ? (record.discount as { code: string }).code
        : undefined;

  if (promo) {
    setValue("promoCode", promo, { shouldDirty: true, shouldValidate: true });
  }

  const dateRaw = record.dateTime;
  if (typeof dateRaw === "string" || dateRaw instanceof Date) {
    const parsed = dateRaw instanceof Date ? dateRaw : new Date(dateRaw);

    if (!Number.isNaN(parsed.getTime())) {
      setValue("dateTime", parsed, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }

  const addonIds = Array.isArray(record.addonsIds)
    ? record.addonsIds.filter((id): id is string => typeof id === "string")
    : Array.isArray(record.addons)
      ? record.addons
          .map((item) =>
            item && typeof item === "object" && "id" in item
              ? String((item as { id: unknown }).id)
              : typeof item === "string"
                ? item
                : "",
          )
          .filter(Boolean)
      : undefined;

  if (addonIds) {
    setValue(
      "addons",
      addonIds.map((id) => ({ id })),
      { shouldDirty: true, shouldValidate: true },
    );
  }

  if (record.fields && typeof record.fields === "object") {
    setValue("fields", record.fields, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }
}

export const appointmentFromSchema = z.object({
  optionId: z.string().optional(),
  addonsIds: z.array(z.string()).optional(),
  customerId: z.string().optional(),
  memberId: z.string(),
  fields: z.record(z.string(), z.any()).optional(),
  dateTime: z.coerce.date<Date>().optional(),
  totalDuration: z.number().optional(),
  preferredSuggestions: z
    .object({
      slots: z.array(z.string()).max(4),
      duration: z.number().int().positive(),
      memberId: z.string().min(1),
    })
    .optional(),
  totalPrice: z.number().optional(),
  note: z.string().optional(),
  status: z.string().optional(),
  discount: z
    .object({
      code: z.string(),
    })
    .optional(),
  customerPackageId: z.string().optional(),
  data: z.record(z.string(), z.any()).optional(),
});

export type AppointmentScheduleFormFrom = z.infer<typeof appointmentFromSchema>;

export type AppointmentScheduleFormProps = Prettify<
  {
    options: AppointmentChoice[];
    knownFields: (Field<WithLabelFieldData> & { _id: string })[];
    customer?: Customer | null;
    currentMemberId: string;
    canAssignMember: boolean;
    smsText?: CustomerAppointmentTextOffer | null;
  } & (
    | ({
        from: AppointmentScheduleFormFrom;
      } & (
        | {
            isEdit: true;
            id: string;
          }
        | {
            isEdit?: false;
            id?: never;
          }
      ))
    | {
        from?: null;
        isEdit?: false;
        id?: never;
      }
  )
>;

const getSelectedFields = (
  selectedOption: AppointmentChoice | undefined,
  selectedAddons: AppointmentAddon[] | undefined,
  knownFields: AppointmentScheduleFormProps["knownFields"],
) => {
  if (!selectedOption) return [];

  const optionAndAddonFields = [
    ...(selectedOption?.fields || []),
    ...(selectedAddons?.flatMap((addon) => addon.fields) || []),
  ]
    .filter((f) => !!f)
    .reduce(
      (map, cur) => ({
        ...map,
        [cur.id]: !!map[cur.id] || !!cur.required,
      }),
      {} as Record<string, boolean>,
    );

  const fieldsWithData = knownFields
    .filter((f) => f._id in optionAndAddonFields)
    .map((f) => ({
      ...f,
      required:
        (!!f.required || optionAndAddonFields[f._id]) && f.type !== "file",
    }));

  return getFields(fieldsWithData);
};

export const AppointmentScheduleForm: React.FC<
  AppointmentScheduleFormProps
> = ({
  options,
  knownFields,
  from,
  isEdit,
  id,
  customer: propsCustomer,
  canAssignMember,
  currentMemberId,
  smsText,
}) => {
  const t = useI18n("admin");
  const [smsConsent, setSmsConsent] = React.useState(false);
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();
  const currencySymbol = useCurrencySymbol();
  const now = React.useMemo(
    () => DateTime.now().set({ second: 0 }).toJSDate(),
    [],
  );

  const formSchema = z
    .object({
      dateTime: z.coerce.date<Date>({
        error: t("appointments.form.dateTimeRequired"),
      }),
      totalDuration: z.coerce
        .number<number>({ error: t("appointments.form.durationRequired") })
        .int(t("appointments.form.durationInteger"))
        .min(1, t("appointments.form.durationMin"))
        .max(60 * 24 * 10, t("appointments.form.durationMax")),
      totalPrice: asOptinalNumberField(
        z.coerce
          .number<number>({ error: t("appointments.form.priceNumber") })
          .min(0, t("appointments.form.priceMin")),
      ),
      option: zNonEmptyString(t("appointments.form.optionRequired")),
      addons: z
        .array(
          z.object({
            id: zNonEmptyString(t("appointments.form.addonRequired")),
          }),
        )
        .optional(),
      fields: z.looseObject({
        name: z.string().trim(),
        email: z.string().trim(),
        phone: z.string().trim(),
      }),

      note: z.string().optional(),
      confirmed: z.coerce.boolean<boolean>().optional(),
      customerId: z.string().optional(),
      promoCode: z.string().optional().nullable(),
      customerPackageId: z.string().optional().nullable(),
      doNotNotifyCustomer: z.coerce.boolean<boolean>().optional(),
      memberId: z.string().optional(),
      acknowledgeUnassignedMember: z.coerce.boolean<boolean>().optional(),
    })
    .superRefine((args, ctx) => {
      const option = options.find((x) => x._id === args.option);
      if (!option) return;

      const addons =
        option.addons.filter((x) => args.addons?.some((a) => a.id === x._id)) ||
        [];

      const unassignedIssues = getUnassignedMemberIssues({
        optionStaff: option.staff,
        addons,
        memberId: args.memberId,
      });

      if (
        unassignedIssues.needsAcknowledgement &&
        !args.acknowledgeUnassignedMember
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["acknowledgeUnassignedMember"],
          message: t("appointments.form.unassignedMember.ackRequired"),
        });
      }

      const selectedFields = getSelectedFields(option, addons, knownFields);

      const fieldSchema = z.object(
        selectedFields.reduce(
          (prev, field) => {
            prev[field.name] = fieldSchemaMapper(field);
            return prev;
          },
          {} as { [field: string]: z.ZodType },
        ),
      );

      const result = fieldSchema.safeParse(args.fields);
      if (!result.success) {
        result.error.issues.forEach((err) => {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["fields", ...err.path],
            message: err.message,
          });
        });
      }
    });

  type FormValues = z.infer<typeof formSchema>;

  const fromOption = from
    ? options.find((o) => o._id === from.optionId)
    : undefined;

  const fromAddons =
    from && fromOption
      ? from.addonsIds?.map((a) => fromOption.addons?.find((o) => o._id === a))
      : undefined;

  const fromDuration = from
    ? from?.totalDuration
      ? (fromOption?.durationType === "fixed"
          ? (effectiveStaffDuration(
              fromOption?.duration,
              fromOption?.staff?.find((s) => s.memberId === from.memberId),
            ) ?? 0)
          : fromOption?.durationMin || 0) +
        (fromAddons?.reduce(
          (sum, addon) =>
            sum +
            (effectiveAddonDuration(
              addon?.duration,
              addon?.staff,
              from.memberId,
            ) || 0),
          0,
        ) || 0)
      : undefined
    : undefined;

  const fromPrice = from
    ? ((fromOption?.durationType === "fixed"
        ? effectiveStaffPrice(
            fromOption?.price,
            fromOption?.staff?.find((s) => s.memberId === from.memberId),
          )
        : (effectiveStaffPrice(
            fromOption?.pricePerHour,
            fromOption?.staff?.find((s) => s.memberId === from.memberId),
          ) || 0) / 60) || 0) +
      (fromAddons?.reduce(
        (sum, addon) =>
          sum +
          (effectiveAddonPrice(addon?.price, addon?.staff, from.memberId) || 0),
        0,
      ) || 0)
    : undefined;

  const initialDateTime = (() => {
    const raw = from?.dateTime as Date | string | undefined;
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
      return raw;
    }

    if (typeof raw === "string" || typeof raw === "number") {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }

    return now;
  })();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "all",
    reValidateMode: "onChange",
    values: {
      dateTime: initialDateTime,
      totalDuration:
        from?.totalDuration ||
        fromDuration ||
        (options[0]?.durationType === "fixed"
          ? options[0]?.duration
          : options[0]?.durationMin || 0) ||
        0,
      totalPrice: from?.totalPrice || fromPrice || undefined,
      addons: from?.addonsIds?.map((id) => ({ id })) || [],
      fields: (from?.fields as AppointmentFields) || {
        name: propsCustomer?.name ?? from?.fields?.name ?? "",
        email: propsCustomer?.email ?? from?.fields?.email ?? "",
        phone: propsCustomer?.phone ?? from?.fields?.phone ?? "",
      },
      customerId: from?.customerId ?? propsCustomer?._id ?? "",
      option: from?.optionId ?? options[0]?._id ?? "",
      confirmed: true,
      note: isEdit ? from?.note || "" : "",
      promoCode: isEdit ? from?.discount?.code : undefined,
      customerPackageId: isEdit
        ? undefined
        : (from?.customerPackageId ?? undefined),
      doNotNotifyCustomer: false,
      memberId: canAssignMember
        ? (from?.memberId ?? currentMemberId ?? undefined)
        : (currentMemberId ?? from?.memberId ?? undefined),
      acknowledgeUnassignedMember: false,
    },
  });

  const [loading, setLoading] = React.useState(false);
  const [confirmOverlap, setConfirmOverlap] = React.useState(false);
  const [unassignedDialogOpen, setUnassignedDialogOpen] = React.useState(false);
  const [calendarEvents, setCalendarEvents] = React.useState<CalendarEvent[]>(
    [],
  );

  const customerId = form.watch("customerId");
  const [customer, setCustomer] = React.useState<
    CustomerListModel | undefined
  >();

  const [member, setMember] = React.useState<OrganizationMember | undefined>();

  const [discount, setDiscount] = React.useState<
    (Discount & { code: string }) | undefined
  >();

  const [customerPackage, setCustomerPackage] = React.useState<
    CustomerPackage | undefined
  >();

  const [isPastDueDialogOpen, setIsPastDueDialogOpen] = React.useState(false);

  const [disabledFields, setDisabledFields] = React.useState<Set<String>>(
    new Set(),
  );

  const router = useRouter();
  const pathname = usePathname() ?? "/dashboard";

  const dateTime = form.watch("dateTime");
  const duration = form.watch("totalDuration");
  const fields = form.watch("fields");
  const price = form.watch("totalPrice");
  const selectedOptionId = form.watch("option");
  const selectedAddonIds = form.watch("addons");
  const selectedMemberId = form.watch("memberId");
  const acknowledgeUnassignedMember = form.watch("acknowledgeUnassignedMember");
  const customerPackageId = form.watch("customerPackageId");
  const promoCode = form.watch("promoCode");
  const packagePrefillId = !isEdit ? from?.customerPackageId : undefined;
  /** Keep customer + package locked only while the prefilled package is still selected. */
  const packageLocked =
    !!packagePrefillId && customerPackageId === packagePrefillId;

  const usingPackage = !!customerPackageId;

  const selectedOption = React.useMemo(
    () => options.find((x) => x._id === selectedOptionId),
    [options, selectedOptionId],
  );

  const selectedAddons = React.useMemo(
    () =>
      selectedOption?.addons?.filter((x) =>
        (selectedAddonIds || []).find((y) => y.id === x._id),
      ),
    [selectedOption, selectedAddonIds],
  );

  const buildAvoContext = React.useCallback((): AvoContext => {
    const addonIds = (selectedAddonIds || [])
      .map((addon) => addon.id)
      .filter(Boolean);

    const customerName =
      customer?.name ||
      (typeof fields?.name === "string" ? fields.name : undefined);

    return {
      route: pathname,
      surface: AVO_APPOINTMENT_SURFACE,
      entityType: "appointment",
      entityId: isEdit && id ? id : null,
      mode: isEdit ? "edit" : "create",
      summary: {
        serviceId: selectedOptionId || undefined,
        serviceName: selectedOption?.name,
        addonIds: addonIds.length ? addonIds : undefined,
        addonNames: selectedAddons?.map((addon) => addon.name).filter(Boolean),
        customerId: customerId || undefined,
        customerName: customerName || undefined,
        memberId: selectedMemberId || undefined,
        memberName: member?.name || undefined,
        durationMinutes: duration || undefined,
        dateTime: dateTime?.toISOString?.() ?? undefined,
        promoCode: promoCode || undefined,
        totalPrice: price,
        note: form.getValues("note") || undefined,
      },
    };
  }, [
    form,
    pathname,
    isEdit,
    id,
    selectedOptionId,
    selectedOption?.name,
    selectedAddonIds,
    selectedAddons,
    customerId,
    customer?.name,
    fields?.name,
    selectedMemberId,
    member,
    duration,
    dateTime,
    promoCode,
    price,
  ]);

  React.useEffect(() => {
    const syncRegistration = () => {
      requestRegisterAvoSurface({
        surface: AVO_APPOINTMENT_SURFACE,
        context: buildAvoContext(),
        getContext: buildAvoContext,
        fillForm: (proposal) =>
          applyAppointmentProposalToForm(
            form.setValue as (
              name: string,
              value: unknown,
              options?: object,
            ) => void,
            proposal,
          ),
      });
    };

    syncRegistration();
    const subscription = form.watch(() => syncRegistration());

    return () => {
      subscription.unsubscribe();
      requestUnregisterAvoSurface(AVO_APPOINTMENT_SURFACE);
    };
  }, [buildAvoContext, form]);

  React.useEffect(() => {
    return subscribeAvoFormFill((detail) => {
      if (detail.surface !== AVO_APPOINTMENT_SURFACE) return;

      applyAppointmentProposalToForm(
        form.setValue as (
          name: string,
          value: unknown,
          options?: object,
        ) => void,
        detail.proposal,
      );
    });
  }, [form]);

  const isOverlaping = React.useMemo(() => {
    const appointmentStart = DateTime.fromJSDate(dateTime);
    const appointmentEnd = appointmentStart.plus({
      minutes: duration || 0,
    });

    return calendarEvents.some((app) => {
      if (isEdit && "_id" in app && app._id === id) return false;

      const appStart = DateTime.fromJSDate(app.dateTime);
      const appEnd = appStart.plus({ minutes: app.totalDuration });

      return (
        (appStart >= appointmentStart && appStart <= appointmentEnd) ||
        (appointmentStart >= appStart && appointmentStart <= appEnd)
      );
    });
  }, [dateTime, duration, calendarEvents]);

  const onSubmit = async (data: FormValues) => {
    try {
      const option = options.find((opt) => opt._id === data.option);
      if (!option) return;

      const addons =
        data.addons
          ?.map((add) => (option.addons || []).find((a) => a._id === add.id))
          .filter((add) => !!add) || [];

      setLoading(true);
      const { addons: __, ...eventOption } = option;

      const selectedFields = getSelectedFields(option, addons, knownFields);

      // Clean up fields when switching option
      const fields = Object.entries(data.fields)
        .filter(([key]) => selectedFields.some((field) => field.name === key))
        .reduce(
          (acc, [name, value]) => ({
            ...acc,
            [name]: value,
          }),
          {
            name: data.fields.name,
            email: data.fields.email,
            phone: data.fields.phone,
          },
        );

      const files = Object.entries(fields)
        .filter(([_, value]) => (value as any) instanceof File)
        .reduce(
          (map, [key, value]) => ({
            ...map,
            [key]: value as unknown as File,
          }),
          {} as Record<string, File>,
        );

      let appointmentDiscount: AppointmentEventRequest["discount"] | undefined =
        undefined;

      if (!data.customerPackageId) {
        if (data.promoCode && !discount) return;

        if (data.promoCode && discount && data.totalPrice) {
          appointmentDiscount = {
            code: data.promoCode,
            discountAmount: getDiscountAmount(data.totalPrice, discount),
          };
        }
      }

      const appointmentEvent: AppointmentEventRequest = {
        dateTime: data.dateTime,
        serviceId: eventOption._id,
        fields,
        totalDuration: data.totalDuration,
        totalPrice: data.customerPackageId ? 0 : data.totalPrice,
        addonsIds: data.customerPackageId
          ? []
          : addons.map((addon) => addon._id),
        note: data.note,
        discount: appointmentDiscount,
        data: from?.data,
        memberId: !isEdit ? data.memberId : undefined,
        acknowledgeUnassignedMember:
          data.acknowledgeUnassignedMember || undefined,
        customerPackageId: data.customerPackageId || undefined,
      };

      let appointmentId = id;
      if (isEdit) {
        await toastPromise(
          appointmentsApi.updateAppointment(
            id,
            appointmentEvent,
            files,
            data.confirmed,
            data.doNotNotifyCustomer,
          ),
          {
            success: t("appointments.form.updatedSuccess"),
            error: t("appointments.form.requestError"),
          },
        );
      } else {
        const result = await toastPromise(
          appointmentsApi.createAppointment(
            appointmentEvent,
            files,
            data.confirmed,
            smsConsent,
          ),
          {
            success: t("appointments.form.scheduledSuccess"),
            error: t("appointments.form.requestError"),
          },
        );

        appointmentId = result._id;
      }

      router.push(`/dashboard/appointments/${appointmentId}`);
    } catch (error: any) {
      if (isSubscriptionPastDueError(error)) {
        setIsPastDueDialogOpen(true);
        return;
      }

      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    setConfirmOverlap(false);
  }, [dateTime, duration, setConfirmOverlap]);

  const { name, email, phone } = fields;

  const selectedFields = React.useMemo(
    () => getSelectedFields(selectedOption, selectedAddons, knownFields),
    [selectedAddons, selectedOption, knownFields],
  );

  const appointment: Appointment | undefined = React.useMemo(() => {
    if (!selectedOption || !selectedMemberId) return undefined;

    const dt = DateTime.fromJSDate(dateTime);

    return {
      _id: id || "",
      date: dt.startOf("day").toJSDate(),
      time: {
        hour: dt.hour,
        minute: dt.minute,
      },
      dateTime,
      endAt: DateTime.fromJSDate(dateTime)
        .plus({ minutes: duration })
        .toJSDate(),
      totalDuration: duration,
      totalPrice: price,
      fields: { name, email, phone },
      service: {
        ...selectedOption,
        fields: undefined,
        addons: undefined,
      },
      fieldsLabels: selectedFields.reduce(
        (acc, field) => ({
          ...acc,
          [field.name]: field.data?.label,
        }),
        {},
      ),
      status: "pending",
      timeZone,
      addons: selectedAddonIds,
      createdAt: now,
      customerId: from?.customerId ?? "unknown",
      customer: (customer as unknown as Customer) ?? {
        _id: "unknown",
        name,
        email,
        phone,
        knownEmails: [],
        knownNames: [],
        knownPhones: [],
      },
      organizationId: "unknown",
      memberId: selectedMemberId,
      member: member ?? {
        _id: selectedMemberId,
        name: "",
        email: "",
        phone: "",
        role: "staff",
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
        organizationId: "unknown",
        userId: "unknown",
        image: undefined,
        language: fallbackLanguage,
      },
    } as unknown as Appointment;
  }, [
    dateTime,
    duration,
    price,
    selectedOption,
    selectedAddonIds,
    selectedMemberId,
    name,
    email,
    phone,
    selectedFields,
    timeZone,
    now,
    from,
    customer,
    id,
    member,
  ]);

  React.useEffect(() => {
    const newAddons = (selectedAddons || [])
      .filter((addon) =>
        selectedOption?.addons?.some((x) => x._id === addon._id),
      )
      .map(({ _id }) => ({ id: _id }));

    form.setValue("addons", newAddons);
  }, [selectedOption]);

  const unassignedIssues = React.useMemo(
    () =>
      getUnassignedMemberIssues({
        optionStaff: selectedOption?.staff,
        optionName: selectedOption?.name,
        addons: selectedAddons,
        memberId: selectedMemberId,
      }),
    [selectedOption, selectedAddons, selectedMemberId],
  );

  const selectedAddonIdsKey = React.useMemo(
    () =>
      (selectedAddonIds || [])
        .map((a) => a.id)
        .sort()
        .join(","),
    [selectedAddonIds],
  );

  const initialWaitlistSelection = React.useRef(
    !isEdit &&
      from?.preferredSuggestions &&
      from.totalDuration === from.preferredSuggestions.duration &&
      selectedMemberId === from.preferredSuggestions.memberId
      ? {
          optionId: selectedOptionId,
          memberId: selectedMemberId,
          addonsKey: selectedAddonIdsKey,
        }
      : null,
  );

  React.useEffect(() => {
    form.setValue("acknowledgeUnassignedMember", false);
    if (unassignedIssues.needsAcknowledgement && selectedMemberId) {
      setUnassignedDialogOpen(true);
    } else {
      setUnassignedDialogOpen(false);
    }
  }, [
    selectedOptionId,
    selectedAddonIdsKey,
    selectedMemberId,
    unassignedIssues.needsAcknowledgement,
    form,
  ]);

  React.useEffect(() => {
    const staffAssignment =
      selectedMemberId &&
      isMemberAssignedToOption(selectedOption?.staff, selectedMemberId)
        ? selectedOption?.staff?.find((s) => s.memberId === selectedMemberId)
        : undefined;

    const duration = appointmentSelectionDuration(
      selectedOption,
      (selectedAddonIds || []).map((addon) => addon.id),
      selectedMemberId,
    );

    let price: number | undefined =
      ((selectedOption?.durationType === "fixed"
        ? effectiveStaffPrice(selectedOption?.price, staffAssignment)
        : effectiveStaffPrice(selectedOption?.pricePerHour, staffAssignment)) ||
        0) +
      (selectedAddons || []).reduce(
        (prev, curr) =>
          prev +
          (effectiveAddonPrice(curr.price, curr.staff, selectedMemberId) || 0),
        0,
      );

    let priceDiscount = 0;
    if (discount && !usingPackage) {
      priceDiscount = getDiscountAmount(price, discount);
    }

    price -= priceDiscount;

    const initialSelection = initialWaitlistSelection.current;
    if (
      initialSelection &&
      (initialSelection.optionId !== selectedOptionId ||
        initialSelection.memberId !== selectedMemberId ||
        initialSelection.addonsKey !== selectedAddonIdsKey)
    ) {
      initialWaitlistSelection.current = null;
    }

    if (!initialWaitlistSelection.current) {
      form.setValue("totalDuration", duration);
    }

    form.setValue(
      "totalPrice",
      usingPackage ? 0 : Math.max(formatAmount(price || 0), 0) || undefined,
    );

    form.trigger("totalDuration");
  }, [
    selectedOption,
    selectedAddons,
    selectedAddonIds,
    selectedOptionId,
    selectedAddonIdsKey,
    selectedMemberId,
    discount,
    form,
    usingPackage,
  ]);

  React.useEffect(() => {
    if (!usingPackage) return;

    form.setValue("addons", []);
    form.setValue("promoCode", null);
    setDiscount(undefined);
  }, [usingPackage, form]);

  React.useEffect(() => {
    if (!customerPackageId || !customerPackage) return;

    if (
      !customerPackage.items.some((item) => item.serviceId === selectedOptionId)
    ) {
      form.setValue("customerPackageId", null);
      setCustomerPackage(undefined);
    }
  }, [selectedOptionId, customerPackage, customerPackageId, form]);

  React.useEffect(() => {
    setDisabledFields((prev) => {
      ["name", "email", "phone"].forEach((field) =>
        customerId ? prev.add(field) : prev.delete(field),
      );

      return prev;
    });
  }, [customerId, setDisabledFields]);

  const smsPhone = String(form.watch("fields.phone") ?? customer?.phone ?? "");
  const smsConsentStatus = useCustomerPhoneSmsConsent(
    !isEdit ? customer?._id : undefined,
    !isEdit ? smsPhone : undefined,
  );

  const onCustomerChange = (c?: CustomerListModel) => {
    setCustomer(c);
    if (!packageLocked) {
      form.setValue("customerPackageId", null);
      setCustomerPackage(undefined);
    }

    if (c?.smsConsent) {
      setSmsConsent(false);
    }

    if (c) {
      form.setValue("fields.name", c.name);
      form.setValue("fields.email", c.email);
      form.setValue("fields.phone", c.phone);
      void form.trigger(["fields.name", "fields.email", "fields.phone"]);
    }
  };

  const uses12HourFormat = use12HourFormat();

  // Use the new selection directly; watched values update on the next render.
  const updateDurationForSelection = (
    optionId: string,
    addonIds: string[],
    memberId: string | undefined,
  ) => {
    const option = options.find((choice) => choice._id === optionId);
    if (!option) return;

    initialWaitlistSelection.current = null;
    form.setValue(
      "totalDuration",
      appointmentSelectionDuration(option, addonIds, memberId),
      { shouldDirty: true, shouldValidate: true },
    );
  };

  return (
    <Form {...form}>
      <SubscriptionPastDueDialog
        open={isPastDueDialogOpen}
        onOpenChange={setIsPastDueDialogOpen}
      />
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex w-full flex-col gap-4 pb-24">
          <div className="flex flex-col md:grid md:grid-cols-2 gap-2">
            <div className="w-full space-y-4 relative px-1 pb-2 content-start">
              <FormField
                control={form.control}
                name="option"
                render={({ field }) => (
                  <FormItem>
                    <FormLabelWithRequiredIndicator required>
                      {t("appointments.form.appointmentType")}
                    </FormLabelWithRequiredIndicator>
                    <FormControl>
                      <Combobox
                        disabled={loading || packageLocked}
                        className="flex w-full font-normal text-lg"
                        searchLabel={t("appointments.form.selectOption")}
                        value={field.value}
                        onItemSelect={(optionId) => {
                          if (optionId === field.value) return;

                          field.onChange(optionId);
                          updateDurationForSelection(
                            optionId,
                            (form.getValues("addons") ?? []).map(
                              (addon) => addon.id,
                            ),
                            form.getValues("memberId"),
                          );
                        }}
                        values={options.map((x) => ({
                          value: x._id,
                          shortLabel: x.name,
                          label: (
                            <div className="flex flex-col gap-1">
                              <div>{x.name}</div>
                              <div className="text-sm text-muted-foreground inline-flex items-center gap-2">
                                <div className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />{" "}
                                  {x.durationType === "fixed"
                                    ? t(
                                        "common.timeDuration",
                                        durationToTime(x.duration),
                                      )
                                    : t("appointments.form.custom")}
                                </div>
                                {x.durationType === "fixed" && !!x.price && (
                                  <div className="inline-flex items-center gap-1">
                                    <DollarSign className="w-3 h-3" />{" "}
                                    {currencyFormat(x.price)}
                                  </div>
                                )}
                                {x.durationType === "flexible" &&
                                  !!x.pricePerHour && (
                                    <div className="inline-flex items-center gap-1">
                                      <DollarSign className="w-3 h-3" />{" "}
                                      {t("common.pricePerHour", {
                                        price: currencyFormat(x.pricePerHour),
                                      })}
                                    </div>
                                  )}
                              </div>
                            </div>
                          ),
                        }))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="addons"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("appointments.form.addons")}</FormLabel>
                    <FormControl>
                      <MultiSelect
                        placeholder={t("appointments.form.selectAddons")}
                        selected={field.value?.map((x) => x.id) || []}
                        onChange={(value) => {
                          field.onChange(value.map((id) => ({ id })));
                          updateDurationForSelection(
                            form.getValues("option"),
                            value,
                            form.getValues("memberId"),
                          );
                        }}
                        disabled={loading || usingPackage}
                        options={
                          selectedOption?.addons.map((addon) => ({
                            value: addon._id,
                            label: addon.name,
                          })) || []
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="totalDuration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabelWithRequiredIndicator required>
                      {t("appointments.form.duration")}
                    </FormLabelWithRequiredIndicator>
                    <FormControl>
                      <DurationInput disabled={loading} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="memberId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("appointments.form.assignTo")}</FormLabel>
                    <FormControl>
                      <MemberSelector
                        value={field.value}
                        onItemSelect={(memberId) => {
                          if (memberId === field.value) return;

                          field.onChange(memberId);
                          updateDurationForSelection(
                            form.getValues("option"),
                            (form.getValues("addons") ?? []).map(
                              (addon) => addon.id,
                            ),
                            memberId,
                          );
                        }}
                        canAssign={canAssignMember}
                        onValueChange={setMember}
                        disabled={loading}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dateTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabelWithRequiredIndicator required>
                      {t("appointments.form.dateTime")}
                    </FormLabelWithRequiredIndicator>
                    <FormControl>
                      <DateTimePicker
                        use12HourFormat={uses12HourFormat}
                        disabled={loading}
                        commitOnChange
                        min={new Date()}
                        timeZone={timeZone}
                        {...field}
                        className="flex w-full"
                        minutesDivisibleBy={5}
                      />
                    </FormControl>
                    <SuggestedAppointmentTimes
                      memberId={selectedMemberId}
                      duration={duration}
                      preferredSuggestions={
                        isEdit ? undefined : from?.preferredSuggestions
                      }
                      appointmentId={isEdit ? id : undefined}
                      disabled={loading}
                      onSelect={(date) => field.onChange(date)}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="customerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("appointments.form.customer")}</FormLabel>
                    <FormControl>
                      <CustomerSelector
                        onItemSelect={field.onChange}
                        value={field.value}
                        disabled={
                          loading ||
                          !!from?.customerId ||
                          !!propsCustomer ||
                          packageLocked
                        }
                        onValueChange={onCustomerChange}
                        allowClear={
                          !from?.customerId && !propsCustomer && !packageLocked
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {!isEdit ? (
                <FormField
                  control={form.control}
                  name="customerPackageId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("appointments.form.package")}</FormLabel>
                      <FormControl>
                        <CustomerPackageSelector
                          value={field.value ?? undefined}
                          customerId={customerId || undefined}
                          serviceId={selectedOptionId || undefined}
                          memberId={selectedMemberId || undefined}
                          dateTime={dateTime}
                          disabled={loading || packageLocked}
                          allowClear={!packageLocked}
                          onItemSelect={(val) => {
                            field.onChange(val ?? null);
                            field.onBlur();
                          }}
                          onValueChange={setCustomerPackage}
                        />
                      </FormControl>
                      {customerPackage ? (
                        <FormDescription>
                          {t("appointments.form.packageRemaining", {
                            remaining: customerPackage.remainingCredits,
                            total: customerPackage.totalCredits,
                          })}
                        </FormDescription>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
              {selectedFields.map((field) => (
                <React.Fragment key={field.name}>
                  {fieldsComponentMap("fields")[field.type](
                    field,
                    // @ts-expect-error ignore typecheck for form.control
                    form.control,
                    loading || disabledFields.has(field.name),
                  )}
                  {field.name === "phone" &&
                  !isEdit &&
                  appointmentSmsConsentKind(smsText) ? (
                    <SmsConsentAttest
                      id="smsConsent"
                      phone={smsPhone}
                      status={
                        customer?._id
                          ? smsConsentStatus
                          : normalizeToE164(smsPhone)
                            ? "missing"
                            : undefined
                      }
                      checked={smsConsent}
                      disabled={loading}
                      onCheckedChange={setSmsConsent}
                    />
                  ) : null}
                </React.Fragment>
              ))}
              <FormField
                control={form.control}
                name="promoCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("appointments.form.discount")}</FormLabel>
                    <FormControl>
                      <PromoCodeSelector
                        onItemSelect={(val) => {
                          field.onChange(val ?? null);
                          field.onBlur();
                        }}
                        value={field.value as string | undefined}
                        disabled={loading || usingPackage}
                        onValueChange={(val) => {
                          setDiscount(val);
                        }}
                        allowClear
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="totalPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("appointments.form.price")}</FormLabel>
                    <FormControl>
                      <InputGroup>
                        <InputGroupAddon
                          className={InputGroupAddonClasses({
                            variant: "prefix",
                          })}
                        >
                          {currencySymbol}
                        </InputGroupAddon>
                        <InputGroupInput>
                          <Input
                            disabled={loading || usingPackage}
                            placeholder="30.00"
                            type="number"
                            className={cn(
                              InputGroupInputClasses({
                                variant: "prefix",
                              }),
                              "rounded-r-none",
                            )}
                            {...field}
                          />
                        </InputGroupInput>

                        <Button
                          variant="outline"
                          className="rounded-l-none border-l-0"
                          disabled={loading || usingPackage}
                          onClick={() => {
                            field.onChange("");
                            field.onBlur();
                          }}
                        >
                          <X className="w-4 h-4 opacity-50" />
                        </Button>
                      </InputGroup>
                    </FormControl>
                    {usingPackage ? (
                      <FormDescription>
                        {t("appointments.form.packageCoversPrice")}
                      </FormDescription>
                    ) : null}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="note"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("appointments.form.note")}</FormLabel>
                    <FormControl>
                      <Textarea autoResize {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {(!isEdit || from?.status === "pending") && (
                <FormField
                  control={form.control}
                  name="confirmed"
                  render={({ field }) => (
                    <SwitchCardFormItem
                      label={t("appointments.form.confirmAppointment")}
                      description={t(
                        "appointments.form.confirmAppointmentDescription",
                      )}
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                      disabled={loading}
                    />
                  )}
                />
              )}
              {isEdit && (
                <FormField
                  control={form.control}
                  name="doNotNotifyCustomer"
                  render={({ field }) => (
                    <SwitchCardFormItem
                      label={t("appointments.form.doNotNotifyCustomer")}
                      description={t(
                        "appointments.form.doNotNotifyCustomerDescription",
                      )}
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                      disabled={loading}
                    />
                  )}
                />
              )}
              {isOverlaping && (
                <SwitchCardFormItem
                  label={t("appointments.form.confirmOverlap")}
                  description={t("appointments.form.confirmOverlapDescription")}
                  checked={confirmOverlap}
                  onCheckedChange={setConfirmOverlap}
                  disabled={loading}
                  required
                />
              )}
              {unassignedIssues.needsAcknowledgement && (
                <FormField
                  control={form.control}
                  name="acknowledgeUnassignedMember"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex flex-row items-center gap-2">
                        <Checkbox
                          id="acknowledge-unassigned-member"
                          disabled={loading}
                          checked={!!field.value}
                          onCheckedChange={(checked) =>
                            field.onChange(!!checked)
                          }
                        />
                        <FormLabel
                          htmlFor="acknowledge-unassigned-member"
                          className="cursor-pointer"
                        >
                          {t("appointments.form.unassignedMember.ackLabel")}
                        </FormLabel>
                      </div>
                      <FormDescription>
                        {t("appointments.form.unassignedMember.ackDescription")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>
            <div className="flex flex-col gap-2">
              {appointment && (
                <AppointmentCalendar
                  appointment={appointment}
                  onEventsLoad={setCalendarEvents}
                />
              )}
            </div>
          </div>
        </div>
        <SaveButton
          form={form}
          ignoreDirty
          isLoading={loading}
          disabled={
            (isOverlaping && !confirmOverlap) ||
            (unassignedIssues.needsAcknowledgement &&
              !acknowledgeUnassignedMember)
          }
          text={t(
            isEdit
              ? "appointments.form.updateAppointment"
              : "appointments.form.scheduleAppointment",
          )}
          mobileText={t(
            isEdit
              ? "appointments.form.updateShort"
              : "appointments.form.scheduleShort",
          )}
        />
      </form>
      <AlertDialog
        open={unassignedDialogOpen}
        onOpenChange={setUnassignedDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("appointments.form.unassignedMember.title")}
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3 text-left">
              <p>{t("appointments.form.unassignedMember.description")}</p>
              {unassignedIssues.optionUnassigned ? (
                <p>
                  {t("appointments.form.unassignedMember.optionNotAssigned", {
                    option: selectedOption?.name || "",
                  })}
                </p>
              ) : null}
              {unassignedIssues.unassignedAddonNames.length > 0 ? (
                <p>
                  {t("appointments.form.unassignedMember.addonsNotAssigned", {
                    addons: unassignedIssues.unassignedAddonNames.join(", "),
                  })}
                </p>
              ) : null}
              <p>{t("appointments.form.unassignedMember.priceDurationHint")}</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setUnassignedDialogOpen(false)}>
              {t("appointments.form.unassignedMember.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  );
};
