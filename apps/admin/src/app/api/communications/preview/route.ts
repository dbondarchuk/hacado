import { getMember, getServicesContainer, getWebsiteUrl } from "@/app/utils";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { requirePermission } from "@/lib/auth/require-permission";
import { renderToStaticMarkup } from "@hacado/email-builder/static";
import { getLoggerFactory } from "@hacado/logger";
import type { Appointment } from "@hacado/types/booking";
import {
  resolveCommunicationEntityId,
  sendCommunicationRequestSchema,
} from "@hacado/types/communication";
import type { Customer } from "@hacado/types/customers";
import { getArguments } from "@hacado/utils/get-arguments";
import { template } from "@hacado/utils/string";
import { getAdminUrl } from "@hacado/utils/website";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function normalizePreviewPayload(body: unknown): unknown {
  if (!body || typeof body !== "object" || Array.isArray(body)) return body;

  const next = { ...(body as Record<string, unknown>) };
  delete next.action;

  if ("customerId" in next) {
    next.customerId = resolveCommunicationEntityId(next.customerId);
  }

  if ("appointmentId" in next) {
    next.appointmentId = resolveCommunicationEntityId(next.appointmentId);
  }

  return next;
}

/**
 * @openapi
 * tags:
 *   - Communications
 * summary: Preview a customer communication
 * description: Supply either customerId or appointmentId, not both. IDs may be bare IDs or labeled values containing an ID. Only email is available; text-message requests return 405. Appointment communication requires permission to update the appointment.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/SendCommunicationInput"
 * responses:
 *   "200":
 *     description: Rendered email preview.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - subject
 *             - html
 *             - args
 *           properties:
 *             subject:
 *               type: string
 *             html:
 *               type: string
 *             args:
 *               $ref: "#/components/schemas/TemplateArgumentsResponse"
 *   "400":
 *     description: Invalid request or rendering failed.
 *   "401":
 *     description: Authentication required for an appointment action.
 *   "403":
 *     description: Permission to update the appointment is required.
 *   "404":
 *     description: Customer or appointment not found.
 *   "405":
 *     description: Free-form text messages are unavailable.
 * x-hacado-components:
 *   SendCommunicationInput:
 *     x-zod-schema:
 *       module: "@hacado/types/communication"
 *       export: sendCommunicationRequestSchema
 *       unrepresentable: date-or-any
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/communications-preview")("POST");
  const permission = await requirePermission("communication", "send", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const member = await getMember();

  const payload = normalizePreviewPayload(await request.json());

  const { error, success, data } =
    sendCommunicationRequestSchema.safeParse(payload);

  if (!success || !data || error) {
    logger.error(
      {
        error: error?.message || error?.toString(),
      },
      "Error parsing communication preview request",
    );

    return NextResponse.json(
      {
        error: "bad_data",
        message: error?.message,
      },
      { status: 400 },
    );
  }

  if (data.channel !== "email") {
    return NextResponse.json(
      {
        error: "sms_unavailable",
        message:
          "SMS is not available. Only email communications can be previewed from Avo.",
      },
      { status: 405 },
    );
  }

  let customer: Customer;
  let appointment: Appointment | null = null;

  if ("appointmentId" in data) {
    const auth = await requireCanUpdateAppointment(data.appointmentId, logger);
    if (!auth.ok) return auth.response;

    appointment = auth.appointment;
    customer = appointment.customer;
  } else {
    const found = await servicesContainer.customersService.getCustomer(
      data.customerId!,
    );

    if (!found) {
      return NextResponse.json(
        {
          error: "customer_not_found",
          message: `Customer ${data.customerId} was not found`,
        },
        { status: 404 },
      );
    }

    customer = found;
  }

  const config = await servicesContainer.configurationService.getConfigurations(
    "booking",
    "general",
    "brand",
    "social",
    "styling",
  );

  const locale = config.brand.language;
  const adminUrl = getAdminUrl();
  const websiteUrl = await getWebsiteUrl();
  const manageLink =
    await servicesContainer.pagesService.findManageAppointmentUrl(websiteUrl);

  const args = getArguments({
    appointment,
    config,
    customer,
    locale,
    adminUrl,
    websiteUrl,
    user: member,
    additionalProperties: { manageLink },
  });

  try {
    const html = await renderToStaticMarkup({
      args,
      document: data.content,
    });

    return NextResponse.json({
      subject: template(data.subject, args),
      html,
      args,
    });
  } catch (renderError) {
    logger.warn(
      { error: renderError },
      "Failed to render communication preview",
    );

    return NextResponse.json(
      {
        error: "render_failed",
        message: "Failed to render email preview",
      },
      { status: 400 },
    );
  }
}
