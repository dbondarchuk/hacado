import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { servicesSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/services";
import { getLoggerFactory } from "@hacado/logger";
import { appointmentOptionSchema } from "@hacado/types/booking";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Catalog Services
 * summary: List services
 * parameters:
 *   - name: page
 *     in: query
 *     schema:
 *       type: integer
 *       default: 1
 *     description: One-based page number.
 *   - name: limit
 *     in: query
 *     schema:
 *       type: integer
 *       default: 10
 *     description: Maximum number of records per page.
 *   - name: search
 *     in: query
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     schema:
 *       type: string
 *     description: JSON array of sort options, for example [{"id":"updatedAt","desc":true}].
 *   - name: priorityId
 *     in: query
 *     schema:
 *       type: string
 *     description: Comma-separated IDs to prioritize.
 * responses:
 *   "200":
 *     description: A page of services.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/CatalogServiceResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   CatalogServiceResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/booking"
 *       export: AppointmentOption
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/catalog/services")("GET");
  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing options API request",
  );

  const params = servicesSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const search = params.search ?? undefined;
  const limit = params.limit;
  const sort = params.sort;

  const offset = (page - 1) * limit;
  const priorityIds = params.priorityId ?? undefined;

  logger.debug(
    {
      page,
      search,
      limit,
      sort,
      offset,
      priorityIds,
    },
    "Fetching options with parameters",
  );

  const res = await servicesContainer.catalogService.getServices({
    offset,
    limit,
    search,
    sort,
    priorityIds,
  });

  logger.debug(
    {
      total: res.total,
      count: res.items.length,
    },
    "Successfully retrieved options",
  );

  const headers = new Headers();
  headers.append("Cache-Control", "private, max-age=3");

  return NextResponse.json(res, { headers });
}

/**
 * @openapi
 * tags:
 *   - Catalog Services
 * summary: Create a service
 * description: Requires the service create permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         x-zod-schema: appointmentOptionSchema
 *         x-zod-component: CatalogServiceInput
 * responses:
 *   "201":
 *     description: Created service.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/CatalogServiceResponse"
 *   "400":
 *     description: Invalid request or missing required input.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission.
 *   "500":
 *     description: The operation failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/catalog/services")("POST");
  const auth = await requirePermission("service", "create", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing service options API request",
  );

  const body = await request.json();

  const { data, error, success } = appointmentOptionSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid service option update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      optionName: data.name,
      optionDurationType: data.durationType,
      optionDurationMin:
        data.durationType === "flexible" ? data.durationMin : undefined,
      optionDurationMax:
        data.durationType === "flexible" ? data.durationMax : undefined,
      optionDurationStep:
        data.durationType === "flexible" ? data.durationStep : undefined,
      optionPricePerHour:
        data.durationType === "flexible" ? data.pricePerHour : undefined,
      optionPrice: data.durationType === "fixed" ? data.price : undefined,
      optionDuration: data.durationType === "fixed" ? data.duration : undefined,
    },
    "Creating new service option",
  );

  try {
    const result = await servicesContainer.catalogService.createService(
      data,
      actor,
    );

    logger.debug(
      {
        optionId: result._id,
        optionName: data.name,
      },
      "Service option created successfully",
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    logger.error(
      {
        optionName: data.name,
        error: error?.message || error?.toString(),
      },
      "Failed to create service option",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to create service option",
        code: "create_service_option_failed",
      },
      { status: 500 },
    );
  }
}
