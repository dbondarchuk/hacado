import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { fieldsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/fields";
import { getLoggerFactory } from "@hacado/logger";
import { fieldSchema } from "@hacado/types/booking";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Catalog Fields
 * summary: List service fields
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
 *     description: A page of service fields.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/CatalogFieldResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   CatalogFieldInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: fieldSchema
 *   CatalogFieldResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/services"
 *       export: CatalogFieldResponse
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/catalog/fields")("GET");
  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing services fields API request",
  );

  const searchParams = fieldsSearchParamsLoader(request.nextUrl.searchParams);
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
    "Parsed search params for service fields",
  );

  const fields = await servicesContainer.catalogService.getFields(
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
      total: fields.total,
      count: fields.items.length,
    },
    "Successfully retrieved service fields",
  );

  const headers = new Headers();
  headers.append("Cache-Control", "private, max-age=3");

  return NextResponse.json(fields, { headers });
}

/**
 * @openapi
 * tags:
 *   - Catalog Fields
 * summary: Create a service field
 * description: Requires the service create permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/CatalogFieldInput"
 * responses:
 *   "201":
 *     description: Created service field.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/CatalogFieldResponse"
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
  const logger = getLoggerFactory("AdminAPI/catalog/fields")("POST");
  const auth = await requirePermission("service", "create", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const body = await request.json();
  const servicesContainer = await getServicesContainer();
  const { data, error, success } = fieldSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid service field update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    const result = await servicesContainer.catalogService.createField(
      data,
      actor,
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to create service field",
        code: "create_service_field_failed",
      },
      { status: 500 },
    );
  }
}
