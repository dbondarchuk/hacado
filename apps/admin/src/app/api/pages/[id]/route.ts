import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { pageSchema } from "@hacado/types/pages";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Get a page
 * responses:
 *   "200":
 *     description: The page.
 *     content:
 *       application/json:
 *         schema:
 *           x-zod-schema:
 *             module: "@hacado/types/pages"
 *             export: pageResponseSchema
 *           x-zod-component: PageResponse
 *   "404":
 *     description: Not found.
 * x-hacado-components:
 *   PageInput:
 *     x-zod-schema:
 *       module: "@hacado/types/pages"
 *       export: pageSchema
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/pages/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/pages/[id]")("GET");
  const permission = await requirePermission("page", "read", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      pageId: id,
    },
    "Getting page",
  );

  const page = await servicesContainer.pagesService.getPage(id);

  if (!page) {
    logger.warn({ pageId: id }, "Page not found");
    return NextResponse.json(
      {
        success: false,
        error: "Page not found",
        code: "page_not_found",
      },
      { status: 404 },
    );
  }

  logger.debug(
    {
      pageId: id,
      pageTitle: page.title,
      pageSlug: page.slug,
    },
    "Page found",
  );

  return NextResponse.json(page);
}

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Update a page
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/PageInput"
 * responses:
 *   "200":
 *     description: Updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request.
 *   "500":
 *     description: The operation failed.
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/pages/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/pages/[id]")("PUT");
  const permission = await requirePermission("page", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      pageId: id,
    },
    "Processing page update request",
  );

  const body = await request.json();

  const { data, error, success } = pageSchema.safeParse(body);
  if (!success) {
    logger.warn({ error, pageId: id }, "Invalid page update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      pageId: id,
      pageTitle: data.title,
      pageSlug: data.slug,
      hasContent: !!data.content,
    },
    "Updating page",
  );

  const actor = await getActor();
  try {
    await servicesContainer.pagesService.updatePage(id, data, actor);

    logger.debug(
      {
        pageId: id,
        pageTitle: data.title,
        pageSlug: data.slug,
      },
      "Page updated successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        pageId: id,
        pageTitle: data.title,
        pageSlug: data.slug,
        error: error?.message || error?.toString(),
      },
      "Failed to update page",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to update page",
        code: "update_page_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Delete a page
 * responses:
 *   "200":
 *     description: Deleted page.
 *     content:
 *       application/json:
 *         schema:
 *           x-zod-schema:
 *             module: "@hacado/types/pages"
 *             export: pageResponseSchema
 *           x-zod-component: PageResponse
 *   "404":
 *     description: Not found.
 *   "500":
 *     description: The operation failed.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/pages/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/pages/[id]")("DELETE");
  const permission = await requirePermission("page", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      pageId: id,
    },
    "Processing page delete request",
  );

  logger.debug(
    {
      pageId: id,
    },
    "Deleting page",
  );

  const actor = await getActor();
  try {
    const page = await servicesContainer.pagesService.deletePage(id, actor);

    if (!page) {
      logger.warn({ pageId: id }, "Page not found for deletion");
      return NextResponse.json(
        {
          success: false,
          error: "Page not found",
          code: "page_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        pageId: id,
        pageTitle: page.title,
        pageSlug: page.slug,
      },
      "Page deleted successfully",
    );

    return NextResponse.json(page);
  } catch (error: any) {
    logger.error(
      {
        pageId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to delete page",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete page",
        code: "delete_page_failed",
      },
      { status: 500 },
    );
  }
}
