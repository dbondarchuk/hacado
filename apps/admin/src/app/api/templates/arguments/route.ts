import { getServicesContainer, getWebsiteUrl } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { Appointment } from "@hacado/types/booking";
import { Customer } from "@hacado/types/customers";
import { getArguments } from "@hacado/utils/get-arguments";
import { getAdminUrl } from "@hacado/utils/website";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-cache";
export const revalidate = 10;

/**
 * @openapi
 * tags:
 *   - Templates
 * summary: Get template arguments
 * description: Provide exactly one of appointmentId or customerId.
 * parameters:
 *   - name: appointmentId
 *     in: query
 *     description: Appointment ID.
 *     schema:
 *       type: string
 *   - name: customerId
 *     in: query
 *     description: Customer ID.
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: Template arguments.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/TemplateArgumentsResponse"
 *   "400":
 *     description: Both IDs or neither ID supplied.
 *   "404":
 *     description: Appointment or customer not found.
 * x-hacado-components:
 *   TemplateArgumentsResponse:
 *     type: object
 *     description: Formatted template variables. Appointment, customer, configuration and app-specific variables depend on the context.
 *     properties:
 *       websiteUrl: { type: string }
 *       manageLink: { type: [string, "null"], description: URL of the published appointment management page, when available. }
 *       adminUrl: { type: string }
 *       locale: { type: string }
 *       currency: { type: string }
 *       logoUrl: { type: [string, "null"] }
 *       statusText: { type: [string, "null"] }
 *       confirmed: { type: boolean }
 *       declined: { type: boolean }
 *       canceled: { type: boolean }
 *       noShow: { type: boolean }
 *       pending: { type: boolean }
 *       colors:
 *         type: object
 *         additionalProperties: { type: string }
 *       restFields:
 *         type: array
 *         items:
 *           type: object
 *           required: [name, label]
 *           properties:
 *             name: { type: string }
 *             label: { type: string }
 *             value: { description: Field-specific value. }
 *       socials:
 *         type: array
 *         items:
 *           type: object
 *           properties:
 *             type: { type: string }
 *             url: { type: string }
 *     additionalProperties: true
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/templates/arguments")("GET");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing templates arguments API request",
  );

  const params = request.nextUrl.searchParams;
  const appointmentId = params.get("appointmentId");
  const customerId = params.get("customerId");

  if (!appointmentId && !customerId) {
    logger.warn("Neither appointmentId nor customerId provided");
    return NextResponse.json(
      {
        code: "id_not_provided",
        error: "Neither appointmentId nor customerId provided",
        success: false,
      },
      { status: 400 },
    );
  }

  if (appointmentId && customerId) {
    logger.warn("Both appointmentId and customerId provided");
    return NextResponse.json(
      {
        code: "both_ids_provided",
        error: "Both appointmentId and customerId provided",
        success: false,
      },
      { status: 400 },
    );
  }

  logger.debug({ appointmentId, customerId }, "Fetching template arguments");

  const config = await servicesContainer.configurationService.getConfigurations(
    "booking",
    "general",
    "brand",
    "social",
    "styling",
  );

  let appointment: Appointment | null = null;
  let customer: Customer;

  if (appointmentId) {
    appointment =
      await servicesContainer.bookingService.getAppointment(appointmentId);

    if (!appointment) {
      logger.warn({ appointmentId }, "Appointment not found");
      return NextResponse.json(
        { error: "appointment_not_found" },
        { status: 404 },
      );
    }

    customer = appointment.customer;
  } else {
    const _customer = await servicesContainer.customersService.getCustomer(
      customerId!,
    );

    if (!_customer) {
      logger.warn({ customerId }, "Customer not found");
      return NextResponse.json(
        { error: "customer_not_found" },
        { status: 404 },
      );
    }

    customer = _customer;
  }

  const adminUrl = getAdminUrl();
  const websiteUrl = await getWebsiteUrl();
  const manageLink =
    await servicesContainer.pagesService.findManageAppointmentUrl(websiteUrl);

  const args = getArguments({
    appointment,
    config,
    customer,
    locale: config.brand.language,
    adminUrl,
    websiteUrl,
    additionalProperties: { manageLink },
  });

  logger.debug(
    {
      appointmentId,
      customerId,
      argumentCount: Object.keys(args).length,
    },
    "Successfully retrieved template arguments",
  );

  return NextResponse.json(args);
}
