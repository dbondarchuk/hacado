import { getActor, getServicesContainer, getSession } from "@/app/utils";
import { getDefaultBookingConfiguration } from "@/components/install/default-booking";
import { sessionCanUseFeature } from "@/lib/billing/subscription-plan-access";
import type { BaseAllKeys } from "@hacado/i18n/keys";

import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import {
  bookingConfigurationSchema,
  flattenCatalogServiceIds,
} from "@hacado/types/configuration/booking";
import { zObjectId } from "@hacado/types/utils";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Booking
 * summary: Get booking options
 * description: Returns booking options available to the organization. Discounts and packages are filtered according to the subscription plan.
 * responses:
 *   "200":
 *     description: Booking options.
 *     content:
 *       application/json:
 *         schema:
 *           x-typescript-schema:
 *             module: "@hacado/types/booking"
 *             export: GetAppointmentOptionsResponse
 *           x-typescript-component: GetAppointmentOptionsResponse
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("API/booking/options")("GET");
  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing booking options API request",
  );

  let response = await servicesContainer.bookingService.getAppointmentOptions();

  const session = await getSession();
  const canUseDiscounts = sessionCanUseFeature(session, "discounts");
  const canUsePackages = sessionCanUseFeature(session, "packages");

  if (!canUseDiscounts || !canUsePackages) {
    logger.debug({ canUseDiscounts, canUsePackages }, "Filtering catalog");

    const filterCatalog = (
      nodes: NonNullable<typeof response.catalog>,
    ): NonNullable<typeof response.catalog> =>
      nodes
        .map((node) => {
          if (node.type === "group") {
            const children = filterCatalog(node.children);
            return children.length ? { ...node, children } : null;
          }

          if (node.type === "package") {
            return canUsePackages ? node : null;
          }

          return node;
        })
        .filter((node): node is NonNullable<typeof node> => node !== null);

    response = {
      ...response,
      showPromoCode: canUseDiscounts ? response.showPromoCode : false,
      packages: canUsePackages ? response.packages : [],
      hasActiveCustomerPackages: canUsePackages
        ? response.hasActiveCustomerPackages
        : false,
      catalog: response.catalog
        ? filterCatalog(response.catalog)
        : response.catalog,
    };
  }

  logger.debug(
    {
      optionsCount: response.options.length,
      showPromoCode: response.showPromoCode,
    },
    "Successfully retrieved booking options",
  );

  return NextResponse.json(response);
}

const addBookingAvailableOptionRequestSchema = z.object({
  optionId: zObjectId(
    "validation.configuration.booking.catalog.serviceId.required" satisfies BaseAllKeys,
  ),
});

/**
 * @openapi
 * tags:
 *   - Booking
 * summary: Add a service to booking options
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - optionId
 *         properties:
 *           optionId:
 *             type: string
 *             description: Service object ID.
 * responses:
 *   "200":
 *     description: The service is already present.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             success:
 *               const: true
 *             alreadyPresent:
 *               const: true
 *   "201":
 *     description: Service added.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             success:
 *               const: true
 *   "400":
 *     description: Invalid option ID.
 *   "404":
 *     description: Service option not found.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/booking/options")("POST");
  const permission = await requirePermission("service", "create", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const actor = await getActor();

  const body = await request.json();
  const parsedBody = addBookingAvailableOptionRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    logger.warn({ error: parsedBody.error }, "Invalid request format");
    return NextResponse.json(
      {
        success: false,
        code: "invalid_request_format",
        error: parsedBody.error,
      },
      { status: 400 },
    );
  }

  logger.debug(
    { optionId: parsedBody.data.optionId },
    "Adding option to booking availability",
  );

  const { optionId } = parsedBody.data;
  const option = await servicesContainer.catalogService.getService(optionId);
  if (!option) {
    logger.warn({ optionId }, "Option not found");
    return NextResponse.json(
      {
        success: false,
        code: "option_not_found",
        error: "Service option not found",
      },
      { status: 404 },
    );
  }

  const existingBooking =
    await servicesContainer.configurationService.getConfiguration("booking");

  const booking =
    existingBooking && Object.keys(existingBooking).length > 0
      ? existingBooking
      : getDefaultBookingConfiguration();

  const catalog = booking.catalog ?? [];
  const alreadyPresent = flattenCatalogServiceIds(catalog).includes(optionId);
  if (alreadyPresent) {
    logger.debug({ optionId }, "Option already present in booking catalog");
    return NextResponse.json({ success: true, alreadyPresent: true });
  }

  logger.debug({ optionId }, "Adding option to booking catalog");

  const nextCatalog = [
    ...catalog,
    { type: "service" as const, id: optionId, serviceId: optionId },
  ];

  const updatedBooking = bookingConfigurationSchema.parse({
    ...booking,
    catalog: nextCatalog,
  });

  await servicesContainer.configurationService.setConfiguration(
    "booking",
    updatedBooking,
    actor,
  );

  logger.debug({ optionId }, "Added option to booking availability");
  return NextResponse.json({ success: true }, { status: 201 });
}
