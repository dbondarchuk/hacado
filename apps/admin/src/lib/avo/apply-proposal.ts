import {
  readSyncedPaymentProposal,
  SYNCED_PAYMENT_INBOX_HREF,
  type AvoApplyResult,
  type AvoProposal,
} from "@hacado/ai-avo";
import {
  isPageHeaderResetField,
  mergePageHeaderPatch,
  resetPageHeaderFields,
} from "@hacado/ai-avo/page-header-change";
import { renderToStaticMarkup } from "@hacado/email-builder/static";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import {
  appointmentAddonSchema,
  AppointmentEvent,
  appointmentEventSchema,
  appointmentOptionSchema,
  appointmentStatuses,
  effectiveAddonDuration,
  effectiveAddonPrice,
  effectiveStaffDuration,
  effectiveStaffPrice,
  getUnassignedMemberIssues,
  isMemberAssignedToOption,
  type SyncedPaymentStandalonePaymentType,
} from "@hacado/types/booking";
import {
  resolveCommunicationEntityId,
  sendCommunicationRequestSchema,
} from "@hacado/types/communication";
import type { ConfigurationKey } from "@hacado/types/configuration";
import {
  configurationSchemaMap,
  getConfigurationSettingsHref,
} from "@hacado/types/configuration";
import { customerSchema } from "@hacado/types/customers";
import type { EventSource } from "@hacado/types/events";
import { pageHeaderSchema } from "@hacado/types/pages";
import type { IServicesContainer } from "@hacado/types/services";
import type {
  MemberInactiveReason,
  OrganizationMember,
  SessionUser,
  UserRole,
} from "@hacado/types/users";
import {
  canChangeAppointmentAssignee,
  canCreateAppointmentForMember,
  canManageTeam,
} from "@hacado/utils/permissions";

import { auth } from "@/app/auth";
import { getArguments } from "@hacado/utils/get-arguments";
import { template } from "@hacado/utils/string";
import { getAdminUrl } from "@hacado/utils/website";
import * as z from "zod";

import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { requirePermission } from "@/lib/auth/require-permission";
import {
  isSubscriptionInactive,
  isSubscriptionPastDue,
} from "@/lib/billing/subscription-access";
import { sessionCanUseFeature } from "@/lib/billing/subscription-plan-access";
import { getLoggerFactory } from "@hacado/logger";

import { applyConnectedAppRequest } from "@/lib/avo/app-apply";
import { getCatalogEntityAdapter } from "@/lib/avo/catalog-adapters";

const loggerFactory = getLoggerFactory("AdminAPI/avo/apply-proposal");

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  return value as Record<string, unknown>;
}

function errorResult(message: string): AvoApplyResult {
  return { status: "error", message };
}

function appointmentSubscriptionBlocked(
  subscriptionStatus: SessionUser["subscriptionStatus"],
): AvoApplyResult | null {
  if (isSubscriptionPastDue(subscriptionStatus)) {
    return {
      status: "error",
      message:
        "Subscription payment is past due. Booking changes are temporarily disabled.",
    };
  }

  if (isSubscriptionInactive(subscriptionStatus)) {
    return {
      status: "error",
      message: "Organization subscription is inactive.",
    };
  }

  return null;
}

async function buildEnrichedAppointmentEvent(
  services: IServicesContainer,
  data: z.infer<typeof appointmentEventSchema>,
): Promise<AppointmentEvent> {
  const { timeZone } =
    await services.configurationService.getConfiguration("general");

  const option = await services.catalogService.getService(data.serviceId);

  if (!option) {
    throw new Error("Service not found");
  }

  const memberId = data.memberId;

  const addons = data.addonsIds?.length
    ? await services.catalogService.getAddonsById(data.addonsIds)
    : undefined;

  const selectedFields = await services.catalogService.getFieldsByNames(
    Object.keys(data.fields),
  );

  const fieldsLabels = selectedFields.reduce(
    (acc, field) => ({ ...acc, [field.name]: field.data?.label }),
    {} as Record<string, string>,
  );

  const staffAssignment =
    memberId && isMemberAssignedToOption(option.staff, memberId)
      ? option.staff?.find((assignment) => assignment.memberId === memberId)
      : undefined;

  const addonsDuration =
    addons?.reduce(
      (sum, addon) =>
        sum +
        (effectiveAddonDuration(addon.duration, addon.staff, memberId) || 0),
      0,
    ) ?? 0;

  const addonsPrice =
    addons?.reduce(
      (sum, addon) =>
        sum + (effectiveAddonPrice(addon.price, addon.staff, memberId) || 0),
      0,
    ) ?? 0;

  const discountEntity = data.discount
    ? await services.catalogService.getDiscountByCode(data.discount.code)
    : undefined;

  const optionDuration =
    option.durationType === "fixed"
      ? (effectiveStaffDuration(option.duration, staffAssignment) ?? 0)
      : (data.totalDuration ?? 0) - addonsDuration;

  const optionPrice =
    option.durationType === "fixed"
      ? effectiveStaffPrice(option.price, staffAssignment)
      : ((effectiveStaffPrice(option.pricePerHour, staffAssignment) || 0) /
          60) *
          (optionDuration || 0) -
        addonsPrice;

  const {
    acknowledgeUnassignedMember: _acknowledgeUnassignedMember,
    customerPackageId,
    serviceId: _serviceId,
    ...eventData
  } = data;

  return {
    ...eventData,
    fields: data.fields,
    fieldsLabels,
    timeZone,
    service: {
      _id: option._id,
      name: option.name,
      price: optionPrice,
      duration: optionDuration,
      durationType: option.durationType,
      isOnline: option.isOnline,
    },
    addons: customerPackageId
      ? undefined
      : addons?.map((addon) => ({
          _id: addon._id,
          name: addon.name,
          price: effectiveAddonPrice(addon.price, addon.staff, memberId),
          duration: effectiveAddonDuration(
            addon.duration,
            addon.staff,
            memberId,
          ),
        })),
    discount:
      customerPackageId || !discountEntity || !data.discount
        ? undefined
        : {
            id: discountEntity._id,
            name: discountEntity.name,
            code: data.discount.code,
            discountAmount: data.discount.discountAmount,
          },
    totalPrice: customerPackageId ? 0 : eventData.totalPrice,
  };
}

async function parseAppointmentEventPayload(
  services: IServicesContainer,
  payload: Record<string, unknown>,
): Promise<
  | { ok: true; data: z.infer<typeof appointmentEventSchema> }
  | { ok: false; message: string }
> {
  const nested = payload.event ?? payload.appointment;
  if (nested) {
    const parsed = appointmentEventSchema.safeParse(nested);
    if (!parsed.success) {
      return { ok: false, message: "Invalid appointment event in proposal" };
    }

    return { ok: true, data: parsed.data };
  }

  const customerId = asString(payload.customerId);
  const serviceId = asString(payload.serviceId);
  const dateTime = payload.dateTime;

  if (!customerId || !serviceId || !dateTime) {
    return {
      ok: false,
      message: "customerId, serviceId, and dateTime are required to create",
    };
  }

  const customer = await services.customersService.getCustomer(customerId);
  if (!customer) {
    return { ok: false, message: "Customer not found" };
  }

  const fieldOverrides = asRecord(payload.fields) ?? {};

  const parsed = appointmentEventSchema.safeParse({
    serviceId,
    dateTime,
    memberId: asString(payload.memberId) || undefined,
    totalDuration:
      Number(payload.totalDuration) || Number(payload.durationMinutes) || 60,
    totalPrice:
      payload.totalPrice !== undefined ? Number(payload.totalPrice) : undefined,
    note: asString(payload.note) || undefined,
    addonsIds: Array.isArray(payload.addonsIds) ? payload.addonsIds : undefined,
    acknowledgeUnassignedMember: payload.acknowledgeUnassignedMember !== false,
    fields: {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      ...fieldOverrides,
    },
  });

  if (!parsed.success) {
    return { ok: false, message: "Invalid appointment fields in proposal" };
  }

  return { ok: true, data: parsed.data };
}

function stringIdList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;

  const ids = value
    .map((entry) => asString(entry))
    .filter((entry): entry is string => Boolean(entry));

  return ids;
}

function mergeAddonIds(
  current: string[] | undefined,
  overrides: Record<string, unknown>,
): string[] | undefined {
  if (Array.isArray(overrides.addonsIds)) {
    return stringIdList(overrides.addonsIds) ?? [];
  }

  let next = [...(current ?? [])];
  const addIds = stringIdList(overrides.addAddonIds);
  const removeIds = new Set(stringIdList(overrides.removeAddonIds) ?? []);

  if (addIds?.length) {
    for (const id of addIds) {
      if (!next.includes(id)) next.push(id);
    }
  }

  if (removeIds.size) {
    next = next.filter((id) => !removeIds.has(id));
  }

  if (Array.isArray(overrides.addonsIds) || addIds?.length || removeIds.size) {
    return next;
  }

  return current;
}

async function appointmentEventFromExisting(
  services: IServicesContainer,
  appointmentId: string,
  overrides: Record<string, unknown>,
): Promise<
  | { ok: true; data: z.infer<typeof appointmentEventSchema> }
  | { ok: false; message: string }
> {
  const appointment =
    await services.bookingService.getAppointment(appointmentId);

  if (!appointment) {
    return { ok: false, message: "Appointment not found" };
  }

  const currentAddonIds = appointment.addons?.map((addon) => addon._id);
  const addonsIds = mergeAddonIds(currentAddonIds, overrides);
  const serviceId = asString(overrides.serviceId) || appointment.service._id;

  const memberId =
    asString(overrides.memberId) || appointment.memberId || undefined;

  const dateTime = overrides.dateTime
    ? new Date(String(overrides.dateTime))
    : appointment.dateTime;

  const note =
    typeof overrides.note === "string"
      ? overrides.note
      : overrides.note === null
        ? undefined
        : appointment.note;

  const fields =
    overrides.fields !== undefined ? overrides.fields : appointment.fields;

  const totalDuration =
    overrides.totalDuration !== undefined
      ? Number(overrides.totalDuration)
      : appointment.totalDuration;

  const totalPrice =
    overrides.totalPrice !== undefined
      ? Number(overrides.totalPrice)
      : appointment.totalPrice;

  const parsed = appointmentEventSchema.safeParse({
    serviceId,
    dateTime,
    memberId,
    totalDuration,
    totalPrice,
    note,
    addonsIds,
    fields,
    discount: appointment.discount
      ? {
          code: appointment.discount.code,
          discountAmount: appointment.discount.discountAmount,
        }
      : undefined,
    acknowledgeUnassignedMember:
      overrides.acknowledgeUnassignedMember !== false,
  });

  if (!parsed.success) {
    return { ok: false, message: "Could not build appointment update payload" };
  }

  return { ok: true, data: parsed.data };
}

export async function applyAppointmentProposal(
  services: IServicesContainer,
  user: SessionUser,
  actor: EventSource,
  proposal: AvoProposal,
): Promise<AvoApplyResult> {
  const logger = loggerFactory("applyAppointmentProposal");
  const payload = proposal.payload ?? {};
  const action = asString(payload.action) || "create";

  const blocked = appointmentSubscriptionBlocked(user.subscriptionStatus);
  if (blocked) return blocked;

  switch (action) {
    case "create": {
      const auth = await requirePermission("appointment", "create", logger);
      if (!auth.ok) return errorResult("Forbidden");

      const parsed = await parseAppointmentEventPayload(services, payload);
      if (!parsed.ok) return errorResult(parsed.message);

      if (!canCreateAppointmentForMember(auth.user, parsed.data.memberId)) {
        return errorResult("Forbidden");
      }

      const unassigned = getUnassignedMemberIssues({
        optionStaff: (
          await services.catalogService.getService(parsed.data.serviceId)
        )?.staff,
        addons: parsed.data.addonsIds?.length
          ? await services.catalogService.getAddonsById(parsed.data.addonsIds)
          : undefined,
        memberId: parsed.data.memberId,
      });

      if (
        unassigned.needsAcknowledgement &&
        !parsed.data.acknowledgeUnassignedMember
      ) {
        return errorResult(
          "Acknowledgement is required for unassigned member selection",
        );
      }

      const event = await buildEnrichedAppointmentEvent(services, parsed.data);

      const appointment = await services.bookingService.createAppointment({
        event,
        confirmed: payload.confirmed !== false,
        force: true,
        eventSource: actor,
        memberId: parsed.data.memberId,
        customerPackageId: parsed.data.customerPackageId,
      });

      return {
        status: "applied",
        editHref: `/dashboard/appointments/${appointment._id}`,
      };
    }
    case "reschedule": {
      const appointmentId = asString(payload.appointmentId);
      if (!appointmentId) {
        return errorResult("appointmentId is required");
      }

      const auth = await requireCanUpdateAppointment(appointmentId, logger);
      if (!auth.ok) return errorResult("Forbidden");

      const appointment =
        await auth.servicesContainer.bookingService.getAppointment(
          appointmentId,
        );

      if (!appointment) {
        return errorResult("Appointment not found");
      }

      const dateTimeRaw =
        payload.dateTime ??
        payload.newDateTime ??
        payload.start ??
        payload.startDateTime;

      const parsedDateTime = dateTimeRaw ? new Date(String(dateTimeRaw)) : null;

      const duration = Math.floor(
        Number(payload.durationMinutes) ||
          Number(payload.duration) ||
          Number(payload.totalDuration) ||
          appointment.totalDuration ||
          0,
      );

      if (
        !parsedDateTime ||
        Number.isNaN(parsedDateTime.getTime()) ||
        !duration
      ) {
        return errorResult("dateTime is required to reschedule");
      }

      await auth.servicesContainer.bookingService.rescheduleAppointment(
        appointmentId,
        parsedDateTime,
        duration,
        actor,
        payload.doNotNotifyCustomer === true,
      );

      return {
        status: "applied",
        editHref: `/dashboard/appointments/${appointmentId}`,
      };
    }
    case "updateStatus": {
      const appointmentId = asString(payload.appointmentId);
      const status = z
        .enum(appointmentStatuses)
        .exclude(["pending"])
        .safeParse(payload.status);

      if (!appointmentId || !status.success) {
        return errorResult("A valid appointmentId and status are required");
      }

      const auth = await requireCanUpdateAppointment(appointmentId, logger);
      if (!auth.ok) return errorResult("Forbidden");

      await auth.servicesContainer.bookingService.changeAppointmentStatus(
        appointmentId,
        status.data,
        actor,
        payload.doNotNotifyCustomer === true,
      );

      return {
        status: "applied",
        editHref: `/dashboard/appointments/${appointmentId}`,
      };
    }
    case "updateNote": {
      const appointmentId = asString(payload.appointmentId);
      if (!appointmentId) {
        return errorResult("appointmentId is required");
      }

      const auth = await requireCanUpdateAppointment(appointmentId, logger);
      if (!auth.ok) return errorResult("Forbidden");

      const note = typeof payload.note === "string" ? payload.note : undefined;

      await auth.servicesContainer.bookingService.updateAppointmentNote(
        appointmentId,
        note,
      );

      return {
        status: "applied",
        editHref: `/dashboard/appointments/${appointmentId}`,
      };
    }
    case "reassign": {
      const appointmentId = asString(payload.appointmentId);
      const memberId = asString(payload.memberId);

      if (!appointmentId || !memberId) {
        return errorResult("appointmentId and memberId are required");
      }

      const auth = await requireCanUpdateAppointment(appointmentId, logger);
      if (!auth.ok) return errorResult("Forbidden");

      if (
        !canChangeAppointmentAssignee(
          auth.user,
          auth.appointment.memberId,
          memberId,
        )
      ) {
        return errorResult("Forbidden");
      }

      const parsed = await appointmentEventFromExisting(
        auth.servicesContainer,
        appointmentId,
        { memberId, acknowledgeUnassignedMember: true },
      );

      if (!parsed.ok) return errorResult(parsed.message);

      parsed.data.memberId = memberId;

      const event = await buildEnrichedAppointmentEvent(
        auth.servicesContainer,
        parsed.data,
      );

      await auth.servicesContainer.bookingService.updateAppointment(
        appointmentId,
        {
          event,
          doNotNotifyCustomer: payload.doNotNotifyCustomer === true,
          eventSource: actor,
        },
      );

      return {
        status: "applied",
        editHref: `/dashboard/appointments/${appointmentId}`,
      };
    }
    case "update": {
      const appointmentId = asString(payload.appointmentId);
      if (!appointmentId) {
        return errorResult("appointmentId is required");
      }

      const auth = await requireCanUpdateAppointment(appointmentId, logger);
      if (!auth.ok) return errorResult("Forbidden");

      const parsed = await appointmentEventFromExisting(
        auth.servicesContainer,
        appointmentId,
        { ...payload, acknowledgeUnassignedMember: true },
      );

      if (!parsed.ok) return errorResult(parsed.message);

      if (
        !canChangeAppointmentAssignee(
          auth.user,
          auth.appointment.memberId,
          parsed.data.memberId,
        )
      ) {
        return errorResult("Forbidden");
      }

      const event = await buildEnrichedAppointmentEvent(
        auth.servicesContainer,
        parsed.data,
      );

      await auth.servicesContainer.bookingService.updateAppointment(
        appointmentId,
        {
          event,
          doNotNotifyCustomer: payload.doNotNotifyCustomer === true,
          eventSource: actor,
        },
      );

      return {
        status: "applied",
        editHref: `/dashboard/appointments/${appointmentId}`,
      };
    }
    default:
      return errorResult(`Unsupported appointment action: ${action}`);
  }
}

export async function applyCustomerProposal(
  services: IServicesContainer,
  actor: EventSource,
  proposal: AvoProposal,
): Promise<AvoApplyResult> {
  const logger = loggerFactory("applyCustomerProposal");
  const payload = proposal.payload ?? {};
  const action = asString(payload.action) || "create";

  if (action === "create") {
    const auth = await requirePermission("customer", "create", logger);
    if (!auth.ok) return errorResult("Forbidden");

    const body = { ...payload };
    delete body.action;

    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return errorResult("Invalid customer data in proposal");
    }

    const result = await services.customersService.createCustomer(
      parsed.data,
      actor,
    );

    return {
      status: "applied",
      editHref: `/dashboard/customers/${result._id}`,
    };
  }

  if (action === "update") {
    const customerId = asString(payload.customerId) || asString(payload.id);
    if (!customerId) {
      return errorResult("customerId is required");
    }

    const auth = await requirePermission("customer", "update", logger);
    if (!auth.ok) return errorResult("Forbidden");

    const body = { ...payload };
    delete body.action;
    delete body.customerId;
    delete body.id;

    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return errorResult("Invalid customer data in proposal");
    }

    await services.customersService.updateCustomer(
      customerId,
      parsed.data,
      actor,
    );

    return {
      status: "applied",
      editHref: `/dashboard/customers/${customerId}`,
    };
  }

  return errorResult(`Unsupported customer action: ${action}`);
}

async function applyBulkPriceChange(
  services: IServicesContainer,
  actor: EventSource,
  payload: Record<string, unknown>,
): Promise<AvoApplyResult> {
  const percentChange = Number(payload.percentChange);
  if (!Number.isFinite(percentChange)) {
    return errorResult("percentChange is required for bulkPrice");
  }

  const factor = 1 + percentChange / 100;
  const target = asString(payload.entityType) || "service";

  const updatePrices = async (
    items: { _id: string; price?: number; pricePerHour?: number }[],
    updater: (item: (typeof items)[number]) => Promise<void>,
  ) => {
    for (const item of items) {
      await updater(item);
    }
  };

  if (target === "service" || target === "both") {
    const { items } = await services.catalogService.getServices({
      limit: 500,
      offset: 0,
    });

    await updatePrices(items, async (service) => {
      const full = await services.catalogService.getService(service._id);
      if (!full) return;

      const parsed = appointmentOptionSchema.safeParse({
        ...full,
        ...(full.durationType === "fixed" && typeof full.price === "number"
          ? {
              price: Math.max(0, Math.round(full.price * factor * 100) / 100),
            }
          : {}),
        ...(full.durationType === "flexible" &&
        typeof full.pricePerHour === "number"
          ? {
              pricePerHour: Math.max(
                0,
                Math.round(full.pricePerHour * factor * 100) / 100,
              ),
            }
          : {}),
      });

      if (!parsed.success) return;

      await services.catalogService.updateService(
        service._id,
        parsed.data,
        actor,
      );
    });
  }

  if (target === "addon" || target === "both") {
    const { items } = await services.catalogService.getAddons({
      limit: 500,
      offset: 0,
    });

    await updatePrices(items, async (addon) => {
      const full = await services.catalogService.getAddon(addon._id);
      if (!full || typeof full.price !== "number") return;

      const next = {
        ...full,
        price: Math.max(0, Math.round(full.price * factor * 100) / 100),
      };

      const parsed = appointmentAddonSchema.safeParse(next);
      if (!parsed.success) return;

      await services.catalogService.updateAddon(addon._id, parsed.data, actor);
    });
  }

  return {
    status: "applied",
    editHref: "/dashboard/catalog/services",
    message: `Applied ${percentChange}% price change`,
  };
}

export async function applyCatalogProposal(
  services: IServicesContainer,
  actor: EventSource,
  proposal: AvoProposal,
): Promise<AvoApplyResult> {
  const logger = loggerFactory("applyCatalogProposal");
  const payload = proposal.payload ?? {};
  const catalogAction =
    asString(payload.catalogAction) ||
    asString(payload.operation) ||
    (asString(payload.action) === "catalogChange"
      ? ""
      : asString(payload.action));

  const entityType = asString(payload.entityType);

  if (catalogAction === "bulkPrice") {
    const auth = await requirePermission("service", "update", logger);
    if (!auth.ok) return errorResult("Forbidden");

    return applyBulkPriceChange(services, actor, payload);
  }

  const permissionKey =
    entityType === "discount"
      ? "discount"
      : entityType === "package"
        ? "package"
        : entityType === "giftCard"
          ? "giftCard"
          : "service";

  const permissionAction =
    catalogAction === "create" || catalogAction === "issue"
      ? "create"
      : catalogAction === "delete"
        ? "delete"
        : catalogAction === "sell"
          ? "sell"
          : catalogAction === "adjust"
            ? "adjust"
            : "update";

  const auth = await requirePermission(
    permissionKey as never,
    permissionAction as never,
    logger,
  );

  if (!auth.ok) return errorResult("Forbidden");

  if (!entityType || !catalogAction) {
    return errorResult("entityType and catalogAction are required");
  }

  const adapter = getCatalogEntityAdapter(entityType);

  if (!adapter) {
    return errorResult(`Unsupported catalog entity: ${entityType}`);
  }

  try {
    const result = await adapter.apply(
      { services, actor },
      catalogAction,
      payload,
    );

    return {
      status: "applied",
      editHref: result.editHref,
      message: result.id ? `Saved ${entityType} ${result.id}` : undefined,
    };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Catalog apply failed";

    return errorResult(message);
  }
}

async function applySendCommunication(
  services: IServicesContainer,
  member: OrganizationMember,
  websiteUrl: string,
  payload: Record<string, unknown>,
): Promise<AvoApplyResult> {
  const normalized = { ...payload };

  if ("customerId" in normalized) {
    normalized.customerId = resolveCommunicationEntityId(normalized.customerId);
  }

  if ("appointmentId" in normalized) {
    normalized.appointmentId = resolveCommunicationEntityId(
      normalized.appointmentId,
    );
  }

  const parsed = sendCommunicationRequestSchema.safeParse(normalized);
  if (!parsed.success) {
    return errorResult(
      "Invalid communication payload (need a valid 24-char customerId or appointmentId)",
    );
  }

  const data = parsed.data;

  let customer;
  let appointment = null;

  if ("appointmentId" in data) {
    appointment = await services.bookingService.getAppointment(
      data.appointmentId,
    );

    if (!appointment) {
      return errorResult("Appointment not found");
    }

    customer = appointment.customer;
  } else {
    const found = await services.customersService.getCustomer(data.customerId!);
    if (!found) return errorResult("Customer not found");

    customer = found;
  }

  const config = await services.configurationService.getConfigurations(
    "booking",
    "general",
    "brand",
    "social",
    "styling",
  );

  const locale = config.brand.language;
  const adminUrl = getAdminUrl();
  const args = getArguments({
    appointment,
    config,
    customer,
    locale,
    adminUrl,
    websiteUrl,
    user: member,
  });

  const customerId = "customerId" in data ? data.customerId : undefined;
  const appointmentId =
    "appointmentId" in data ? data.appointmentId : undefined;

  const handledBy = customerId
    ? ("apps.communications.handledBy.customer" satisfies BaseAllKeys)
    : ("apps.communications.handledBy.appointment" satisfies BaseAllKeys);

  if (data.channel !== "email") {
    return errorResult(
      "SMS is not available. Only email communications can be sent from Avo.",
    );
  }

  const body = await renderToStaticMarkup({
    args,
    document: data.content,
  });

  await services.notificationService.sendEmail({
    email: {
      body,
      subject: template(data.subject, args),
      to: customer.email,
    },
    handledBy,
    participantType: "customer",
    appointmentId,
    customerId,
    memberId: member._id,
  });

  return { status: "applied", message: "Communication sent" };
}

const SETTINGS_AREA_ALIASES: Record<string, ConfigurationKey> = {
  brand: "brand",
  booking: "booking",
  schedule: "schedule",
  "text-messaging": "textMessaging",
  textMessaging: "textMessaging",
};

function normalizeSettingsArea(raw: string): ConfigurationKey | "" {
  if (!raw) return "";

  const key = SETTINGS_AREA_ALIASES[raw] ?? raw;
  return key in configurationSchemaMap ? (key as ConfigurationKey) : "";
}

function mergeSettingsData(
  existing: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...existing };

  for (const [key, value] of Object.entries(patch)) {
    const current = result[key];
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      current &&
      typeof current === "object" &&
      !Array.isArray(current)
    ) {
      result[key] = mergeSettingsData(
        current as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else {
      result[key] = value;
    }
  }

  return result;
}

async function applyPageHeaderChange(
  services: IServicesContainer,
  actor: EventSource,
  payload: Record<string, unknown>,
): Promise<AvoApplyResult> {
  const pageHeaderAction =
    asString(payload.pageHeaderAction) || asString(payload.headerAction);

  const headerId = asString(payload.headerId);
  let data = asRecord(payload.data);

  if (!data) {
    return errorResult("data is required");
  }

  const resetFields = payload.resetFields;
  if (
    resetFields !== undefined &&
    (!Array.isArray(resetFields) || !resetFields.every(isPageHeaderResetField))
  ) {
    return errorResult("Invalid header override fields");
  }

  if (
    pageHeaderAction === "update" ||
    (headerId && pageHeaderAction !== "create")
  ) {
    if (!headerId) {
      return errorResult("headerId is required for update");
    }

    const existing = await services.pagesService.getPageHeader(headerId);

    if (!existing) {
      return errorResult("Page header not found");
    }

    const existingFields: Record<string, unknown> = {
      name: existing.name,
      menu: existing.menu,
      position: existing.position,
      backgroundColor: existing.backgroundColor,
      textColor: existing.textColor,
      hideName: existing.hideName,
      showLogo: existing.showLogo,
      logo: existing.logo,
      logoSize: existing.logoSize,
      logoNameFontSize: existing.logoNameFontSize,
      logoNameFontWeight: existing.logoNameFontWeight,
      customLogoText: existing.customLogoText,
      sticky: existing.sticky,
      backdropBlur: existing.backdropBlur,
      shadow: existing.shadow,
      fullWidthContent: existing.fullWidthContent,
      collapseMenuOnOverflow: existing.collapseMenuOnOverflow,
      collapsedMenuBehavior: existing.collapsedMenuBehavior,
      useCustomMenuButton: existing.useCustomMenuButton,
      menuButton: existing.menuButton,
      useCustomWidth: existing.useCustomWidth,
      borderRadius: existing.borderRadius,
      width: existing.width,
      topOffset: existing.topOffset,
      allowContentAbove: existing.allowContentAbove,
      scrolled: existing.scrolled,
      mobile: existing.mobile,
    };

    if (resetFields?.length && payload.merge !== true) {
      return errorResult("Resetting header overrides requires merge");
    }

    if (payload.merge === true) {
      const definedExisting = Object.fromEntries(
        Object.entries(existingFields).filter(
          ([, value]) => value !== undefined,
        ),
      );

      data = mergePageHeaderPatch(definedExisting, data);
    }

    if (resetFields?.length) {
      data = resetPageHeaderFields(data, resetFields);
    }

    const parsed = pageHeaderSchema.safeParse(data);

    if (!parsed.success) {
      return errorResult("Invalid page header payload");
    }

    const unique = await services.pagesService.checkUniquePageHeaderName(
      parsed.data.name,
      headerId,
    );

    if (!unique) {
      return errorResult("Page header name must be unique");
    }

    await services.pagesService.updatePageHeader(headerId, parsed.data, actor);

    return {
      status: "applied",
      editHref: `/dashboard/pages/headers/${headerId}`,
    };
  }

  if (resetFields?.length) {
    return errorResult("Cannot reset overrides on a new header");
  }

  const parsed = pageHeaderSchema.safeParse(data);

  if (!parsed.success) {
    return errorResult("Invalid page header payload");
  }

  const unique = await services.pagesService.checkUniquePageHeaderName(
    parsed.data.name,
  );

  if (!unique) {
    return errorResult("Page header name must be unique");
  }

  const created = await services.pagesService.createPageHeader(
    parsed.data,
    actor,
  );

  return {
    status: "applied",
    editHref: `/dashboard/pages/headers/${created._id}`,
  };
}

async function applySettingsChange(
  services: IServicesContainer,
  actor: EventSource,
  payload: Record<string, unknown>,
): Promise<AvoApplyResult> {
  const settingsArea = normalizeSettingsArea(asString(payload.settingsArea));
  let data = payload.data ?? payload.configuration ?? payload.values;

  if (!settingsArea || !data) {
    return errorResult("settingsArea and data are required");
  }

  const schema = configurationSchemaMap[settingsArea];
  if (!schema) {
    return errorResult("Invalid settings area");
  }

  if (payload.merge === true) {
    const patch = asRecord(data);
    if (!patch) return errorResult("Invalid settings payload");

    const existing =
      await services.configurationService.getConfiguration(settingsArea);

    data = mergeSettingsData(existing as Record<string, unknown>, patch);
  }

  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    return errorResult("Invalid settings payload");
  }

  await services.configurationService.setConfiguration(
    settingsArea,
    parsed.data,
    actor,
  );

  return {
    status: "applied",
    editHref: getConfigurationSettingsHref(settingsArea),
  };
}

const TEAM_INVITE_ROLES = ["admin", "coordinator", "staff"] as const;

async function applyTeamChange(
  services: IServicesContainer,
  user: SessionUser,
  actor: EventSource,
  apiRequest: Request,
  payload: Record<string, unknown>,
): Promise<AvoApplyResult> {
  if (!canManageTeam(user)) {
    return errorResult("Forbidden");
  }

  const teamAction = asString(payload.teamAction);

  if (teamAction === "invite") {
    const email = asString(payload.email);
    const role = asString(payload.role);

    if (!email || !role) {
      return errorResult("email and role are required");
    }

    if (
      !TEAM_INVITE_ROLES.includes(role as (typeof TEAM_INVITE_ROLES)[number])
    ) {
      return errorResult("Invalid role");
    }

    const inviteRole = role as (typeof TEAM_INVITE_ROLES)[number];

    if (!(await services.teamService.canInviteMoreMembers())) {
      return errorResult("No available user slots");
    }

    try {
      await auth.api.createInvitation({
        body: {
          email,
          role: inviteRole,
          organizationId: user.organizationId,
        },
        headers: apiRequest.headers,
      });

      return {
        status: "applied",
        editHref: "/dashboard/settings/team",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "invite_failed";

      return errorResult(message);
    }
  }

  if (teamAction === "updateRole") {
    const memberId = asString(payload.memberId);
    const role = asString(payload.role);

    if (!memberId || !role) {
      return errorResult("memberId and role are required");
    }

    if (
      !TEAM_INVITE_ROLES.includes(role as (typeof TEAM_INVITE_ROLES)[number])
    ) {
      return errorResult("Invalid role");
    }

    const updated = await services.teamService.updateMemberRole(
      memberId,
      role as Exclude<UserRole, "owner">,
      actor,
    );

    if (!updated) {
      return errorResult("Failed to update member role");
    }

    return {
      status: "applied",
      editHref: "/dashboard/settings/team",
    };
  }

  if (teamAction === "deactivate") {
    const memberId = asString(payload.memberId);
    if (!memberId) return errorResult("memberId is required");

    const result = await services.teamService.deactivateMember(
      memberId,
      "removed" satisfies MemberInactiveReason,
      actor,
      { force: payload.force === true },
    );

    if (!result.ok) {
      return errorResult(result.code);
    }

    return {
      status: "applied",
      editHref: "/dashboard/settings/team",
    };
  }

  if (teamAction === "reactivate") {
    const memberId = asString(payload.memberId);
    if (!memberId) return errorResult("memberId is required");

    const updated = await services.teamService.reactivateMember(
      memberId,
      actor,
    );

    if (!updated) {
      return errorResult("Could not reactivate member");
    }

    return {
      status: "applied",
      editHref: "/dashboard/settings/team",
    };
  }

  return errorResult("Unsupported teamAction");
}

async function resolveSyncedPaymentId(
  service: IServicesContainer["syncedPaymentsService"],
  action: {
    paymentAction: string;
    syncedPaymentId?: string;
    externalId?: string;
  },
): Promise<string | AvoApplyResult> {
  if (action.paymentAction === "confirmAll") return "";

  if (action.syncedPaymentId) {
    const byId = await service.get(action.syncedPaymentId);
    if (byId) return String(byId._id);
  }

  const captureId = action.externalId || action.syncedPaymentId || "";
  if (!captureId) {
    return errorResult("syncedPaymentId or externalId is required");
  }

  const listed = await service.list({ externalId: captureId, limit: 2 });
  const match = listed.items[0];

  if (listed.total === 1 && match) return String(match._id);

  if (listed.total === 0) {
    return errorResult(`No synced payment found for ${captureId}`);
  }

  return errorResult(
    "More than one synced payment matches that id. Ask the user to pick one.",
  );
}

async function applyPaymentAction(
  services: IServicesContainer,
  actor: EventSource,
  payload: Record<string, unknown>,
): Promise<AvoApplyResult> {
  const logger = loggerFactory("applyPaymentAction");
  const auth = await requirePermission("syncedPayment", "manage", logger);
  if (!auth.ok) return errorResult("Forbidden");

  if (!sessionCanUseFeature({ user: auth.user }, "financials")) {
    return errorResult("Synced payments are not included on this plan.");
  }

  const parsed = readSyncedPaymentProposal(payload);
  if (!parsed.ok) return errorResult(parsed.error);

  const service = services.syncedPaymentsService;
  const action = parsed.value;
  const resolvedId = await resolveSyncedPaymentId(service, action);
  if (typeof resolvedId !== "string") return resolvedId;

  const syncedPaymentId = resolvedId;

  switch (action.paymentAction) {
    case "confirm":
      await service.confirm(syncedPaymentId, actor);
      break;
    case "confirmAll": {
      const result = await service.confirmAllMatched(actor, {
        ...(action.start || action.end
          ? {
              range: {
                ...(action.start ? { start: new Date(action.start) } : {}),
                ...(action.end ? { end: new Date(action.end) } : {}),
              },
            }
          : {}),
        ...(action.externalId ? { externalId: action.externalId } : {}),
      });

      return {
        status: "applied",
        message: `Approved ${result.count} matched synced ${result.count === 1 ? "payment" : "payments"}.`,
        editHref: SYNCED_PAYMENT_INBOX_HREF,
      };
    }
    case "reject":
      await service.reject(syncedPaymentId, actor);
      break;
    case "assign":
      await service.assign(syncedPaymentId, action.appointmentId ?? "", actor);
      break;
    case "reassign":
      await service.reassign(
        syncedPaymentId,
        action.appointmentId ?? "",
        actor,
      );

      break;
    case "unassign":
      await service.unassign(syncedPaymentId, actor);
      break;
    case "ignore":
      await service.ignore(syncedPaymentId, actor);
      break;
    case "record":
      await service.recordStandalone(
        syncedPaymentId,
        {
          customerId: action.customerId ?? "",
          paymentType: action.paymentType as SyncedPaymentStandalonePaymentType,
        },
        actor,
      );

      break;
    case "unrecord":
      await service.unrecord(syncedPaymentId, actor);
      break;
    case "updateAmounts":
      await service.updateAmounts(
        syncedPaymentId,
        {
          paymentAmount: action.paymentAmount ?? 0,
          tip: action.tip ?? 0,
          paymentType: action.paymentType ?? "payment",
        },
        actor,
      );

      break;
    case "revertAmounts":
      await service.revertAmounts(syncedPaymentId, actor);
      break;
    default:
      return errorResult(`Unsupported payment action: ${action.paymentAction}`);
  }

  return {
    status: "applied",
    editHref: SYNCED_PAYMENT_INBOX_HREF,
  };
}

export async function applyGenericProposal(
  services: IServicesContainer,
  user: SessionUser,
  actor: EventSource,
  member: OrganizationMember,
  websiteUrl: string,
  apiRequest: Request,
  proposal: AvoProposal,
): Promise<AvoApplyResult> {
  const payload = proposal.payload ?? {};
  const action = asString(payload.action);

  if (action === "sendCommunication") {
    const auth = await requirePermission(
      "communication",
      "send",
      getLoggerFactory("AvoCommunication")("apply"),
    );

    if (!auth.ok) return errorResult("Forbidden");

    return applySendCommunication(services, member, websiteUrl, payload);
  }

  if (action === "settingsChange") {
    return applySettingsChange(services, actor, payload);
  }

  if (action === "payment" || payload.paymentAction) {
    return applyPaymentAction(services, actor, payload);
  }

  if (action === "teamChange") {
    if (payload.settingsArea) {
      return applySettingsChange(services, actor, payload);
    }

    return applyTeamChange(services, user, actor, apiRequest, payload);
  }

  if (action === "pageHeaderChange") {
    return applyPageHeaderChange(services, actor, payload);
  }

  if (payload.app || payload.appId) {
    return applyConnectedAppRequest(services, user, apiRequest, payload, actor);
  }

  return errorResult("Unsupported generic proposal");
}

export async function applyAvoProposal(input: {
  services: IServicesContainer;
  user: SessionUser;
  actor: EventSource;
  member: OrganizationMember;
  websiteUrl: string;
  apiRequest: Request;
  proposal: AvoProposal;
}): Promise<AvoApplyResult> {
  switch (input.proposal.kind) {
    case "appointment":
      return applyAppointmentProposal(
        input.services,
        input.user,
        input.actor,
        input.proposal,
      );
    case "customer":
      return applyCustomerProposal(input.services, input.actor, input.proposal);
    case "catalog":
      return applyCatalogProposal(input.services, input.actor, input.proposal);
    case "generic":
      return applyGenericProposal(
        input.services,
        input.user,
        input.actor,
        input.member,
        input.websiteUrl,
        input.apiRequest,
        input.proposal,
      );
    default:
      return errorResult("Unsupported proposal type");
  }
}
