import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { addonsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/addons";
import { getLoggerFactory } from "@hacado/logger";
import { appointmentAddonSchema } from "@hacado/types/booking";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Catalog Addons
 * summary: List service addons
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
 *   - name: includeUsage
 *     in: query
 *     schema:
 *       type: boolean
 *     description: Include usage information.
 * responses:
 *   "200":
 *     description: A page of service addons.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/CatalogAddonResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   CatalogAddonInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: appointmentAddonSchema
 *   CatalogAddonResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/services"
 *       export: CatalogAddonResponse
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/catalog/addons")("GET");
  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing services addons API request",
  );

  const searchParams = addonsSearchParamsLoader(request.nextUrl.searchParams);

  const includeUsage = searchParams.includeUsage ?? false;
  const search = searchParams.search ?? undefined;
  const sort = searchParams.sort ?? undefined;
  const page = searchParams.page;
  const limit = searchParams.limit;
  const offset = (page - 1) * limit;

  logger.debug(
    {
      searchParams,
    },
    "Parsed search params for service addons",
  );

  const addons = await servicesContainer.catalogService.getAddons(
    {
      search,
      sort,
      offset,
      limit,
    },
    includeUsage,
  );

  logger.debug(
    {
      total: addons.total,
      count: addons.items.length,
    },
    "Successfully retrieved service addons",
  );

  const headers = new Headers();
  headers.append("Cache-Control", "private, max-age=3");

  return NextResponse.json(addons, { headers });
}

/**
 * @openapi
 * tags:
 *   - Catalog Addons
 * summary: Create a service addon
 * description: Requires the service create permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/CatalogAddonInput"
 * responses:
 *   "201":
 *     description: Created service addon.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/CatalogAddonResponse"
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
  const logger = getLoggerFactory("AdminAPI/catalog/addons")("POST");
  const auth = await requirePermission("service", "create", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const body = await request.json();
  const { data, error, success } = appointmentAddonSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid service addon update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    const result = await servicesContainer.catalogService.createAddon(
      data,
      actor,
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    logger.error(
      {
        addonName: data.name,
        error: error?.message || error?.toString(),
      },
      "Failed to create service addon",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to create service addon",
        code: "create_service_addon_failed",
      },
      { status: 500 },
    );
  }
}
