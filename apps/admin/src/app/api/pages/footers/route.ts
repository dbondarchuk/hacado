import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { pageFootersSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/pages";
import { getLoggerFactory } from "@hacado/logger";
import { pageFooterSchema } from "@hacado/types/pages";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: List page footers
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
 *     description: A page of page footers.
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
 *                   export: pageFooterListResponseSchema
 *                 x-zod-component: PageFooterListResponse
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   PageFooterInput:
 *     x-zod-schema:
 *       module: "@hacado/types/pages"
 *       export: pageFooterSchema
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/pages/footers")("GET");
  const permission = await requirePermission("page", "read", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing pages footers API request",
  );

  const params = pageFootersSearchParamsLoader(request.nextUrl.searchParams);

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
    "Fetching page footers with parameters",
  );

  const response = await servicesContainer.pagesService.getPageFooters({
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
    "Successfully retrieved page footers",
  );

  return NextResponse.json(response);
}

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Create a page footer
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/PageFooterInput"
 * responses:
 *   "201":
 *     description: Created page footer.
 *     content:
 *       application/json:
 *         schema:
 *           x-zod-schema:
 *             module: "@hacado/types/pages"
 *             export: pageFooterResponseSchema
 *           x-zod-component: PageFooterResponse
 *   "400":
 *     description: Invalid request.
 *   "500":
 *     description: The operation failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/pages/footers")("POST");
  const permission = await requirePermission("page", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing page footers API request",
  );

  const body = await request.json();

  const { data, error, success } = pageFooterSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid page footer update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      pageFooterName: data.name,
    },
    "Creating new page footer",
  );

  const actor = await getActor();
  try {
    const result = await servicesContainer.pagesService.createPageFooter(
      data,
      actor,
    );

    logger.debug(
      {
        pageFooterId: result._id,
        pageFooterName: data.name,
      },
      "Page footer created successfully",
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    logger.error(
      {
        pageFooterName: data.name,
        error: error?.message || error?.toString(),
      },
      "Failed to create page footer",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to create page footer",
        code: "create_page_footer_failed",
      },
      { status: 500 },
    );
  }
}
