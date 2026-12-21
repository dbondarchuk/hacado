import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { pagesSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/pages";
import { getLoggerFactory } from "@hacado/logger";
import { PageLimitReachedError } from "@hacado/types/billing";
import { PageListModelWithUrl, pageSchema } from "@hacado/types/pages";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: List pages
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
 *   - name: published
 *     in: query
 *     schema:
 *       type: string
 *     description: Comma-separated true/false publication states.
 *   - name: tags
 *     in: query
 *     schema:
 *       type: string
 *     description: Comma-separated tags.
 * responses:
 *   "200":
 *     description: A page of pages.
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
 *                   export: pageListResponseSchema
 *                 x-zod-component: PageListResponse
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   PageInput:
 *     x-zod-schema:
 *       module: "@hacado/types/pages"
 *       export: pageSchema
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/pages")("GET");
  const permission = await requirePermission("page", "read", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing pages API request",
  );

  const params = pagesSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const search = params.search || undefined;
  const limit = params.limit;
  const sort = params.sort;
  const publishStatus = params.published;
  const tags = params.tags || undefined;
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
    "Fetching pages with parameters",
  );

  const response = await servicesContainer.pagesService.getPages({
    search,
    limit,
    sort,
    offset,
    publishStatus,
    tags,
    priorityIds,
  });

  logger.debug(
    {
      total: response.total,
      count: response.items.length,
    },
    "Successfully retrieved pages",
  );

  const items = response.items.map(
    (page) =>
      ({
        ...page,
        slug: page.slug === "home" ? "" : page.slug,
        url: `${request.nextUrl.origin}/${page.slug === "home" ? "" : page.slug}`,
      }) satisfies PageListModelWithUrl,
  );

  return NextResponse.json({ ...response, items });
}

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Create a page
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/PageInput"
 * responses:
 *   "201":
 *     description: Created page.
 *     content:
 *       application/json:
 *         schema:
 *           x-zod-schema:
 *             module: "@hacado/types/pages"
 *             export: pageResponseSchema
 *           x-zod-component: PageResponse
 *   "400":
 *     description: Invalid request.
 *   "402":
 *     description: The page limit for the current plan has been reached.
 *   "500":
 *     description: The operation failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/pages")("POST");
  const permission = await requirePermission("page", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing pages API request",
  );

  const body = await request.json();

  const { data, error, success } = pageSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid page update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      pageTitle: data.title,
      pageSlug: data.slug,
      hasContent: !!data.content,
    },
    "Creating new page",
  );

  const actor = await getActor();
  try {
    const result = await servicesContainer.pagesService.createPage(data, actor);

    logger.debug(
      {
        pageId: result._id,
        pageTitle: data.title,
        pageSlug: data.slug,
      },
      "Page created successfully",
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof PageLimitReachedError) {
      logger.warn({ limit: error.limit }, "Free tier page limit reached");
      return NextResponse.json(
        {
          success: false,
          code: error.code,
          message: error.message,
          limit: error.limit,
        },
        { status: 402 },
      );
    }

    logger.error(
      {
        pageTitle: data.title,
        pageSlug: data.slug,
        error: error instanceof Error ? error.message : String(error),
      },
      "Failed to create page",
    );

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to create page",
        code: "create_page_failed",
      },
      { status: 500 },
    );
  }
}
