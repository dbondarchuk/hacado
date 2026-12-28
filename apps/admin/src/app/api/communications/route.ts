import { getMember, getServicesContainer, getWebsiteUrl } from "@/app/utils";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { requirePermission } from "@/lib/auth/require-permission";
import { renderToStaticMarkup } from "@hacado/email-builder/static";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import {
  coreTemplateResourceProviders,
  discoverAppTemplateResources,
  resolveTemplateResources,
  TemplateResourceAccessError,
} from "@hacado/services/template-resources";
import { formatArguments } from "@hacado/utils/format-arguments";

import { getLoggerFactory } from "@hacado/logger";
import { Appointment } from "@hacado/types/booking";
import {
  resolveCommunicationEntityId,
  sendCommunicationRequestSchema,
} from "@hacado/types/communication";
import { Customer } from "@hacado/types/customers";
import { okStatus } from "@hacado/types/general";
import { template } from "@hacado/utils/string";
import { getTemplateArguments } from "@hacado/utils/template-arguments";
import { getAdminUrl } from "@hacado/utils/website";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Communications
 * summary: Send a customer communication
 * description: Supply either customerId or appointmentId, not both. IDs may be bare IDs or labeled values containing an ID. Only email is available; text-message requests return 405. Appointment communication requires permission to update the appointment.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/SendCommunicationInput"
 * responses:
 *   "200":
 *     description: Email sent.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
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
  const logger = getLoggerFactory("AdminAPI/communications")("POST");
  const permission = await requirePermission("communication", "send", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const member = await getMember();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing communications API request",
  );

  const raw = await request.json();
  const normalized =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (() => {
          const next = { ...(raw as Record<string, unknown>) };

          if ("customerId" in next) {
            next.customerId = resolveCommunicationEntityId(next.customerId);
          }

          if ("appointmentId" in next) {
            next.appointmentId = resolveCommunicationEntityId(
              next.appointmentId,
            );
          }

          return next;
        })()
      : raw;

  const { error, success, data } =
    sendCommunicationRequestSchema.safeParse(normalized);

  if (!success || !data || error) {
    logger.error(
      {
        error: error?.message || error?.toString(),
      },
      "Error parsing communication request",
    );

    return NextResponse.json(
      {
        error: "bad_data",
        message: error?.message,
      },
      { status: 400 },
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
    const _customer = await servicesContainer.customersService.getCustomer(
      data.customerId!, // Customer Id will be present
    );

    if (!_customer) {
      logger.error(
        {
          error: "customer_not_found",
          message: `Customer ${data.customerId} was not found`,
        },
        "Customer not found",
      );

      return NextResponse.json(
        {
          error: "customer_not_found",
          message: `Customer ${data.customerId} was not found`,
        },
        { status: 404 },
      );
    }

    customer = _customer;
  }

  const config = await servicesContainer.configurationService.getConfigurations(
    "booking",
    "general",
    "brand",
    "social",
    "styling",
  );

  const locale = config.brand.language;
  let resourceArguments: Record<string, unknown> = {};
  if (data.channel === "email") {
    try {
      const appProviders = await discoverAppTemplateResources(
        servicesContainer,
        permission.user,
        { customerId: customer._id, appointmentId: appointment?._id },
      );

      resourceArguments = await resolveTemplateResources(
        {
          services: servicesContainer,
          user: permission.user,
          customerId: customer._id,
          appointmentId: appointment?._id,
        },
        [data.subject, data.content],
        data.resourceBindings ?? [],
        [
          ...coreTemplateResourceProviders,
          ...appProviders.map((entry) => entry.provider),
        ],
      );
    } catch (error) {
      logger.warn(
        { err: error, stage: "resolve_resources" },
        "Communication resources unavailable",
      );

      return NextResponse.json(
        {
          message:
            error instanceof Error ? error.message : "Resource unavailable",
        },
        {
          status:
            error instanceof TemplateResourceAccessError ? error.status : 409,
        },
      );
    }
  }

  const adminUrl = getAdminUrl();
  const websiteUrl = await getWebsiteUrl();
  logger.debug({ adminUrl, websiteUrl }, "Admin URL and website URL found");

  const args = await getTemplateArguments(servicesContainer, {
    appointment,
    config,
    customer,
    locale,
    adminUrl,
    websiteUrl,
    user: member,
  });

  const formattedResources = formatArguments(
    resourceArguments,
    locale,
    config.general.currency,
    config.general.country,
    config.general.timeZone,
  );

  if (Object.keys(formattedResources).some((key) => Object.hasOwn(args, key))) {
    logger.warn(
      { reason: "argument_collision" },
      "Communication resources rejected",
    );

    return NextResponse.json(
      { message: "Template resource arguments conflict" },
      { status: 409 },
    );
  }

  Object.assign(args, formattedResources);

  logger.debug("Communication arguments prepared");

  const customerId = "customerId" in data ? data.customerId : undefined;
  const appointmentId =
    "appointmentId" in data ? data.appointmentId : undefined;

  const handledBy = customerId
    ? ("apps.communications.handledBy.customer" satisfies BaseAllKeys)
    : ("apps.communications.handledBy.appointment" satisfies BaseAllKeys);

  if (data.channel === "text-message") {
    logger.error("Free-form text messages are not available.");
    return NextResponse.json(
      { message: "Free-form text messages are not available." },
      { status: 405 },
    );
  }

  switch (data.channel) {
    // case "text-message": {
    //   const blocked = await getSubscriptionFeatureBlockedResponse("sms");
    //   if (blocked) return blocked;

    //   const body = template(data.content, args);
    //   await servicesContainer.notificationService.sendTextMessage({
    //     body,
    //     handledBy,
    //     participantType: "customer",
    //     phone: customer.phone,
    //     sender: config.general.name,
    //     customerId,
    //     appointmentId,
    //     webhookData: {
    //       customerId,
    //       appointmentId,
    //     },
    //     memberId: member._id,
    //   });

    //   break;
    // }

    case "email": {
      logger.debug("Rendering email body");
      const body = await renderToStaticMarkup({
        args: args,
        document: data.content,
      });

      await servicesContainer.notificationService.sendEmail({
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

      logger.debug("Email sent");

      break;
    }
  }

  logger.info({ success: true }, "Communication sent successfully");

  return NextResponse.json(okStatus);
}
