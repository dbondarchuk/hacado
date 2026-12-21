import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { pageHeadersSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/pages";
import { getLoggerFactory } from "@hacado/logger";
import { pageHeaderSchema } from "@hacado/types/pages";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: List page headers
 * parameters:
 *   - name: page
 *     in: query
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     schema:
 *       type: integer
 *       default: 10
 *   - name: search
 *     in: query
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     schema:
 *       type: string
 *     description: JSON array of sort options.
 *   - name: priorityId
 *     in: query
 *     schema:
 *       type: string
 *     description: Comma-separated IDs to prioritize.
 * responses:
 *   "200":
 *     description: A page of page headers.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 x-zod-schema:
 *                   module: "@hacado/types/pages"
 *                   export: pageHeaderListResponseSchema
 *                 x-zod-component: PageHeaderListResponse
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   PageHeaderInput:
 *     x-zod-schema:
 *       module: "@hacado/types/pages"
 *       export: pageHeaderSchema
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/pages/headers")("GET");
  const permission = await requirePermission("page", "read", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing pages headers API request",
  );

  const params = pageHeadersSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const search = params.search || undefined;
  const limit = params.limit;
  const sort = params.sort;
  const priorityIds = params.priorityId ?? undefined;

  const offset = (page - 1) * limit;

  logger.debug(
    {
      page,
      search,
      limit,
      sort,
      offset,
      priorityIds,
    },
    "Fetching page headers with parameters",
  );

  const response = await servicesContainer.pagesService.getPageHeaders({
    search,
    limit,
    sort,
    offset,
    priorityIds,
  });

  logger.debug(
    {
      total: response.total,
      count: response.items.length,
    },
    "Successfully retrieved page headers",
  );

  return NextResponse.json(response);
}

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Create a page header
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/PageHeaderInput"
 * responses:
 *   "201":
 *     description: Created page header.
 *     content:
 *       application/json:
 *         schema:
 *           x-zod-schema:
 *             module: "@hacado/types/pages"
 *             export: pageHeaderResponseSchema
 *           x-zod-component: PageHeaderResponse
 *   "400":
 *     description: Invalid request.
 *   "500":
 *     description: The operation failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/pages/headers")("POST");
  const permission = await requirePermission("page", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing page headers API request",
  );

  const body = await request.json();

  const { data, error, success } = pageHeaderSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid page header update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      pageHeaderName: data.name,
    },
    "Creating new page header",
  );

  const actor = await getActor();
  try {
    const result = await servicesContainer.pagesService.createPageHeader(
      data,
      actor,
    );

    logger.debug(
      {
        pageHeaderId: result._id,
        pageHeaderName: data.name,
      },
      "Page header created successfully",
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    logger.error(
      {
        pageHeaderName: data.name,
        error: error?.message || error?.toString(),
      },
      "Failed to create page header",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to create page header",
        code: "create_page_header_failed",
      },
      { status: 500 },
    );
  }
}
