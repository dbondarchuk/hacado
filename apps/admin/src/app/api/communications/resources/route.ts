import { getServicesContainer } from "@/app/utils";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import {
  discoverAppTemplateResources,
  resolveTemplateResourceProvider,
  resolveTemplateResources,
} from "@hacado/services/template-resources";
import { resolveCommunicationEntityId } from "@hacado/types/communication";
import { formatArguments } from "@hacado/utils/format-arguments";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const schema = z
  .object({
    customerId: z.string().optional(),
    appointmentId: z.string().optional(),
    provider: z.string().max(200).optional(),
    asset: z.string().max(200).optional(),
    search: z.string().max(100).optional(),
    page: z.number().int().min(1).max(1000).default(1),
  })
  .refine((input) => !!input.customerId !== !!input.appointmentId)
  .refine((input) => !!input.provider === !!input.asset);

/**
 * @openapi
 * tags:
 *   - Communications
 * summary: Discover or list communication template resources
 * description: Supply exactly one of customerId or appointmentId. Omit provider and asset to discover available definitions, or supply both to list resource options. Appointment access requires permission to update the appointment.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         properties:
 *           customerId:
 *             type: string
 *           appointmentId:
 *             type: string
 *           provider:
 *             type: string
 *             maxLength: 200
 *           asset:
 *             type: string
 *             maxLength: 200
 *           search:
 *             type: string
 *             maxLength: 100
 *           page:
 *             type: integer
 *             minimum: 1
 *             maximum: 1000
 *             default: 1
 *         oneOf:
 *           - required: [customerId]
 *             not:
 *               required: [appointmentId]
 *           - required: [appointmentId]
 *             not:
 *               required: [customerId]
 *         dependentRequired:
 *           provider: [asset]
 *           asset: [provider]
 * responses:
 *   "200":
 *     description: Available definitions, or resource options and pagination when provider and asset are supplied.
 *     content:
 *       application/json:
 *         schema:
 *           oneOf:
 *             - type: object
 *               required: [definitions]
 *               properties:
 *                 definitions:
 *                   type: array
 *                   items:
 *                     type: object
 *                     additionalProperties: true
 *             - type: object
 *               required: [items, hasMore]
 *               properties:
 *                 items:
 *                   type: array
 *                   items:
 *                     type: object
 *                     required: [value, label, binding, arguments]
 *                     properties:
 *                       value: { type: string }
 *                       label: { type: string }
 *                       binding:
 *                         type: object
 *                         required: [provider, asset, resourceId, revision]
 *                         properties:
 *                           provider: { type: string }
 *                           asset: { type: string }
 *                           resourceId: { type: string }
 *                           revision: { type: string }
 *                       arguments:
 *                         type: object
 *                         additionalProperties: true
 *                 hasMore: { type: boolean }
 *   "400":
 *     description: Invalid resource request.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Communication or appointment permission required.
 *   "404":
 *     description: Customer, appointment, or resource provider not found.
 *   "409":
 *     description: Resources could not be discovered or listed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/communication-resources")("POST");
  logger.debug({ event: "function.enter" }, "Loading communication resources");
  const permission = await requirePermission("communication", "send", logger);
  if (!permission.ok) return permission.response;

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    logger.warn(
      { reason: "invalid_request" },
      "Communication resources rejected",
    );

    return NextResponse.json(
      { message: "Invalid resource request" },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const services = await getServicesContainer();
  let customerId: string;
  let appointmentId: string | undefined;
  if (input.appointmentId) {
    appointmentId = resolveCommunicationEntityId(input.appointmentId);
    const auth = await requireCanUpdateAppointment(appointmentId, logger);
    if (!auth.ok) return auth.response;

    customerId = auth.appointment.customerId;
  } else {
    customerId = resolveCommunicationEntityId(input.customerId);
    if (!(await services.customersService.getCustomer(customerId))) {
      logger.warn(
        { reason: "customer_not_found" },
        "Communication resources rejected",
      );

      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 },
      );
    }
  }

  try {
    const context = {
      services,
      user: permission.user,
      customerId,
      appointmentId,
    };

    const entries = await discoverAppTemplateResources(
      services,
      permission.user,
      { customerId, appointmentId },
    );

    if (!input.provider && !input.asset) {
      logger.debug(
        { event: "function.return", count: entries.length },
        "Communication resource definitions loaded",
      );

      return NextResponse.json(
        { definitions: entries.map((item) => item.definition) },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const entry = entries.find(
      (item) =>
        item.definition.provider === input.provider &&
        item.definition.asset === input.asset,
    );

    if (!entry) {
      logger.warn(
        {
          provider: input.provider,
          asset: input.asset,
          reason: "provider_unavailable",
        },
        "Communication resources rejected",
      );

      return NextResponse.json(
        { message: "Resource unavailable" },
        { status: 404 },
      );
    }

    const listed = await entry.list({
      search: input.search,
      page: input.page,
      limit: 25,
    });

    const config = await services.configurationService.getConfigurations(
      "general",
      "brand",
    );

    const items = await Promise.all(
      listed.items.map(async (item) => {
        const resolved = await resolveTemplateResourceProvider(
          entry.provider,
          context,
          item.id,
        );

        const binding = {
          provider: entry.definition.provider,
          asset: entry.definition.asset,
          resourceId: item.id,
          revision: resolved.version,
        };

        const content = entry.definition.roots.map((root) => `{{${root}}}`);
        const args = await resolveTemplateResources(
          context,
          content,
          [binding],
          [entry.provider],
        );

        return {
          value: item.id,
          label: item.label,
          binding,
          arguments: formatArguments(
            args,
            config.brand.language,
            config.general.currency,
            config.general.country,
            config.general.timeZone,
          ),
        };
      }),
    );

    logger.debug(
      {
        event: "function.return",
        provider: input.provider,
        asset: input.asset,
        count: items.length,
      },
      "Communication resources loaded",
    );

    return NextResponse.json(
      { items, hasMore: listed.hasMore },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    logger.warn(
      { err, stage: "discover_or_list" },
      "Communication resources unavailable",
    );

    return NextResponse.json(
      { message: "Resources unavailable" },
      { status: 409 },
    );
  }
}
