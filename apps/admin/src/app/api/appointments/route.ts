import { getActor, getServicesContainer, getUser } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getSubscriptionBlockingResponseForAppointmentWriteActions } from "@/utils/subscription/subscription-access";
import { appointmentsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/appointments";
import { getLoggerFactory } from "@hacado/logger";
import { AppointmentLimitReachedError } from "@hacado/types/billing";
import {
  AppointmentEvent,
  appointmentEventSchema,
  effectiveAddonDuration,
  effectiveAddonPrice,
  effectiveStaffDuration,
  effectiveStaffPrice,
  getUnassignedMemberIssues,
  isMemberAssignedToOption,
  PackageError,
} from "@hacado/types/booking";
import { gateMemberIds } from "@hacado/utils/gate-member-ids";
import {
  canCreateAppointmentForMember,
  hasPermission,
} from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * operationId: listAppointments
 * tags:
 *   - Appointments
 * summary: List appointments
 * description: Defaults to pending and confirmed appointments, newest created first. Results are scoped to the user's access.
 * parameters:
 *   - name: page
 *     in: query
 *     description: One-based page number.
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     description: Number of results per page.
 *     schema:
 *       type: integer
 *       default: 10
 *   - name: search
 *     in: query
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     description: JSON array of sort options, for example [{"id":"createdAt","desc":true}].
 *     schema:
 *       type: string
 *   - name: start
 *     in: query
 *     description: Start of the appointment date range.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     description: End of the appointment date range.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: referenceDate
 *     in: query
 *     description: Reference date for distance-based sorting.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: status
 *     in: query
 *     description: Comma-separated statuses. Defaults to confirmed,pending.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *         enum:
 *           x-hacado-import:
 *             module: "@hacado/types/booking"
 *             export: appointmentStatuses
 *   - name: option
 *     in: query
 *     description: Comma-separated service IDs.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *   - name: customer
 *     in: query
 *     description: Comma-separated customer IDs.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *   - name: member
 *     in: query
 *     description: Comma-separated member IDs.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *   - name: discount
 *     in: query
 *     description: Comma-separated discount IDs.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *   - name: package
 *     in: query
 *     description: Comma-separated package IDs.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *   - name: customerPackageId
 *     in: query
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: Appointments
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - items
 *             - total
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/Appointment"
 *             total:
 *               type: integer
 *               minimum: 0
 *   "400":
 *     description: Invalid request
 *   "401":
 *     description: Missing, invalid, expired, or revoked credentials
 *   "403":
 *     description: The user does not have access
 *   "500":
 *     description: Request failed
 * x-hacado-components:
 *   AppointmentInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: appointmentEventSchema
 *   Appointment:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: Appointment
 * x-hacado-tag-descriptions:
 *   Appointments: List and retrieve appointments, create or update them, and change their status or note. Creation and updates use multipart form data; the appointment field contains a JSON-encoded appointment object. The list defaults to pending and confirmed appointments, newest created first.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/appointments")("GET");
  const permission = await requirePermission("appointment", "read", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const user = await getUser();

  if (!hasPermission(user, "appointment", "readAll") && !user.memberId) {
    return NextResponse.json(
      { success: false, code: "forbidden", error: "Forbidden" },
      { status: 403 },
    );
  }

  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing appointments API request",
  );

  const params = appointmentsSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const search = params.search ?? undefined;
  const limit = params.limit;
  const sort = params.sort;
  const status = params.status ?? undefined;
  const start = params.start ?? undefined;
  const end = params.end ?? undefined;
  const referenceDate = params.referenceDate ?? undefined;
  const optionIds = params.option ?? undefined;
  const customerIds = params.customer ?? undefined;
  const memberIds = gateMemberIds(user, params.member ?? undefined);
  const packageIds = params.package ?? undefined;
  const customerPackageId = params.customerPackageId ?? undefined;
  const discountIds = params.discount ?? undefined;

  const offset = (page - 1) * limit;

  logger.debug(
    {
      page,
      search,
      limit,
      sort,
      status,
      start,
      end,
      referenceDate,
      offset,
      customerPackageId,
      packageIds,
    },
    "Fetching appointments with parameters",
  );

  const res = await servicesContainer.bookingService.getAppointments({
    offset,
    limit,
    search,
    sort,
    status,
    range: start || end ? { start, end } : undefined,
    referenceDate,
    optionId: optionIds ?? undefined,
    customerId: customerIds ?? undefined,
    memberId: memberIds ?? undefined,
    discountId: discountIds ?? undefined,
    packageId: packageIds ?? undefined,
    customerPackageId,
  });

  logger.debug(
    {
      total: res.total,
      count: res.items.length,
    },
    "Successfully retrieved appointments",
  );

  return NextResponse.json(res);
}

/**
 * @openapi
 * operationId: createAppointment
 * tags:
 *   - Appointments
 * summary: Create an appointment
 * description: Submit multipart form data. The appointment field contains a JSON-encoded AppointmentInput.
 * requestBody:
 *   required: true
 *   content:
 *     multipart/form-data:
 *       schema:
 *         type: object
 *         required:
 *           - appointment
 *         properties:
 *           appointment:
 *             type: string
 *             description: JSON-encoded appointment object. See the AppointmentInput schema.
 *             contentMediaType: application/json
 *             contentSchema:
 *               $ref: "#/components/schemas/AppointmentInput"
 *             example: '{"serviceId":"SERVICE_ID","dateTime":"2026-12-28T15:00:00Z","totalDuration":60,"fields":{"name":"Alex Example","email":"alex@example.com","phone":"+15550123456"}}'
 *           confirmed:
 *             type: string
 *             enum:
 *               - "true"
 *               - "false"
 *             description: Set to "true" to confirm the appointment.
 *           fileField:
 *             type: array
 *             items:
 *               type: string
 *             description: Repeat for each file field; include the corresponding file as file_<field name>.
 *           smsConsent:
 *             type: string
 *             enum:
 *               - "true"
 *               - "false"
 *             description: "For creation: whether the owner attests to SMS consent."
 *           doNotNotifyCustomer:
 *             type: string
 *             enum:
 *               - "true"
 *               - "false"
 *             description: "For updates: suppress the customer notification."
 *         additionalProperties: true
 * responses:
 *   "201":
 *     description: Created appointment
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/Appointment"
 *   "400":
 *     description: Invalid request
 *   "401":
 *     description: Missing, invalid, expired, or revoked credentials
 *   "402":
 *     description: The subscription or appointment limit prevents this action
 *   "403":
 *     description: The user does not have access
 *   "500":
 *     description: Request failed
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/appointments")("POST");
  const permission = await requirePermission("appointment", "create", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const eventSource = await getActor();

  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing create appointment API request",
  );

  const blockedResponse =
    await getSubscriptionBlockingResponseForAppointmentWriteActions();

  if (blockedResponse) {
    return blockedResponse;
  }

  const formData = await request.formData();
  const appointmentJson = formData.get("appointment") as string;
  if (!appointmentJson) {
    return NextResponse.json(
      {
        success: false,
        error: "Appointment JSON is required",
        code: "appointment_json_required",
      },
      { status: 400 },
    );
  }

  const { data, success, error } = appointmentEventSchema.safeParse(
    JSON.parse(appointmentJson),
  );

  if (!success) {
    logger.warn({ error }, "Invalid appointment JSON");
    return NextResponse.json(
      { success: false, error, code: "invalid_appointment_json" },
      { status: 400 },
    );
  }

  if (!canCreateAppointmentForMember(permission.user, data.memberId)) {
    return NextResponse.json(
      { success: false, code: "forbidden", error: "Forbidden" },
      { status: 403 },
    );
  }

  const fileFields = formData.getAll("fileField") as string[];
  const files = fileFields.reduce(
    (acc, field) => ({
      ...acc,
      [field]: formData.get(`file_${field}`) as File,
    }),
    {} as Record<string, File>,
  );

  if (Object.values(files).some((file) => !file)) {
    logger.warn({ files, fileFields }, "Invalid files");
    return NextResponse.json(
      { success: false, error: "Invalid files", code: "invalid_files" },
      { status: 400 },
    );
  }

  const confirmed = formData.get("confirmed") === "true";
  if (formData.get("smsConsent") === "true" && data.fields.phone) {
    const forwardedFor = request.headers.get("x-forwarded-for");
    await servicesContainer.smsConsentService.recordCustomerSmsConsent({
      phone: data.fields.phone,
      consented: true,
      source: "owner_attested",
      ip: forwardedFor?.split(",")[0]?.trim() || undefined,
    });
  }

  const { timeZone } =
    await servicesContainer.configurationService.getConfiguration("general");

  const option = await servicesContainer.catalogService.getService(
    data.serviceId,
  );

  if (!option) {
    logger.warn({ serviceId: data.serviceId }, "Service not found");
    return NextResponse.json(
      { success: false, error: "Service not found", code: "option_not_found" },
      { status: 400 },
    );
  }

  if (!data.fields.name || !data.fields.email || !data.fields.phone) {
    logger.warn({ fields: data.fields }, "Fields are required");
    return NextResponse.json(
      { success: false, error: "Fields are required", code: "fields_required" },
      { status: 400 },
    );
  }

  const addons = data.addonsIds?.length
    ? await servicesContainer.catalogService.getAddonsById(data.addonsIds)
    : undefined;

  const unassignedIssues = getUnassignedMemberIssues({
    optionStaff: option.staff,
    addons,
    memberId: data.memberId,
  });

  if (
    unassignedIssues.needsAcknowledgement &&
    !data.acknowledgeUnassignedMember
  ) {
    logger.warn(
      {
        memberId: data.memberId,
        optionUnassigned: unassignedIssues.optionUnassigned,
        unassignedAddonNames: unassignedIssues.unassignedAddonNames,
      },
      "Unassigned member acknowledgement required",
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "Acknowledgement is required when the selected member is not assigned to the option or one or more addons",
        code: "acknowledge_unassigned_member_required",
      },
      { status: 400 },
    );
  }

  const discount = data.discount
    ? await servicesContainer.catalogService.getDiscountByCode(
        data.discount.code,
      )
    : undefined;

  const selectedFields =
    await servicesContainer.catalogService.getFieldsByNames(
      Object.keys(data.fields),
    );

  const fieldsLabels = selectedFields.reduce(
    (acc, field) => ({ ...acc, [field.name]: field.data?.label }),
    {} as Record<string, string>,
  );

  const staffAssignment =
    data.memberId && isMemberAssignedToOption(option.staff, data.memberId)
      ? option.staff?.find(
          (assignment) => assignment.memberId === data.memberId,
        )
      : undefined;

  const addonsDuration =
    addons?.reduce(
      (sum, addon) =>
        sum +
        (effectiveAddonDuration(addon.duration, addon.staff, data.memberId) ||
          0),
      0,
    ) ?? 0;

  const addonsPrice =
    addons?.reduce(
      (sum, addon) =>
        sum +
        (effectiveAddonPrice(addon.price, addon.staff, data.memberId) || 0),
      0,
    ) ?? 0;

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

  const appointmentEvent: AppointmentEvent = {
    ...eventData,
    fields: Object.entries(data.fields)
      .filter(([key]) => !(key in (files || {})))
      .reduce(
        (acc, [key, value]) => ({ ...acc, [key]: value }),
        {} as AppointmentEvent["fields"],
      ),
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
          price: effectiveAddonPrice(addon.price, addon.staff, data.memberId),
          duration: effectiveAddonDuration(
            addon.duration,
            addon.staff,
            data.memberId,
          ),
        })),
    discount:
      customerPackageId || !discount || !data.discount
        ? undefined
        : {
            id: discount._id,
            name: discount.name,
            code: data.discount.code,
            discountAmount: data.discount.discountAmount,
          },
    totalPrice: customerPackageId ? 0 : eventData.totalPrice,
  };

  let appointment;
  try {
    appointment = await servicesContainer.bookingService.createAppointment({
      event: appointmentEvent,
      confirmed,
      force: true,
      files,
      eventSource,
      memberId: data.memberId,
      customerPackageId,
    });
  } catch (error) {
    if (error instanceof AppointmentLimitReachedError) {
      return NextResponse.json(
        {
          success: false,
          code: error.code,
          message: error.message,
          limit: error.limit,
          settingsUrl: "/dashboard/settings/brand?activeTab=general",
        },
        { status: 402 },
      );
    }

    if (error instanceof PackageError) {
      return NextResponse.json(
        {
          success: false,
          code: error.code,
          message: error.message,
        },
        { status: 400 },
      );
    }

    throw error;
  }

  logger.debug(
    {
      appointmentId: appointment._id,
    },
    "Appointment created successfully",
  );

  return NextResponse.json(appointment, { status: 201 });
}
