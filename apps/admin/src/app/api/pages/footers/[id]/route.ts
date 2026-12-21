import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { pageFooterSchema } from "@hacado/types/pages";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Get a page footer
 * responses:
 *   "200":
 *     description: The page footer.
 *     content:
 *       application/json:
 *         schema:
 *           x-zod-schema:
 *             module: "@hacado/types/pages"
 *             export: pageFooterResponseSchema
 *           x-zod-component: PageFooterResponse
 *   "404":
 *     description: Not found.
 *   "500":
 *     description: The operation failed.
 * x-hacado-components:
 *   PageFooterInput:
 *     x-zod-schema:
 *       module: "@hacado/types/pages"
 *       export: pageFooterSchema
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/pages/footers/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/pages/footers/[id]")("GET");
  const permission = await requirePermission("page", "read", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug({ id }, "Getting footer");

  try {
    const footer = await servicesContainer.pagesService.getPageFooter(id);

    if (!footer) {
      logger.warn({ id }, "Footer not found");
      return NextResponse.json(
        {
          success: false,
          error: "Footer not found",
          code: "footer_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug({ id, name: footer.name }, "Footer found");

    return NextResponse.json(footer);
  } catch (error: any) {
    logger.error(
      {
        id,
        error: error?.message || error?.toString(),
      },
      "Failed to get page footer",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get page footer",
        code: "get_page_footer_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Update a page footer
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/PageFooterInput"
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
  { params }: RouteContext<"/api/pages/footers/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/pages/footers/[id]")("PUT");
  const permission = await requirePermission("page", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      pageFooterId: id,
    },
    "Processing page footer update request",
  );

  const body = await request.json();

  const { data, error, success } = pageFooterSchema.safeParse(body);
  if (!success) {
    logger.warn(
      { error, pageFooterId: id },
      "Invalid page footer update model format",
    );

    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      pageFooterId: id,
      pageFooterName: data.name,
    },
    "Updating page footer",
  );

  const actor = await getActor();
  try {
    await servicesContainer.pagesService.updatePageFooter(id, data, actor);

    logger.debug(
      {
        pageFooterId: id,
        pageFooterName: data.name,
      },
      "Page footer updated successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        pageFooterId: id,
        pageFooterName: data.name,
        error: error?.message || error?.toString(),
      },
      "Failed to update page footer",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to update page footer",
        code: "update_page_footer_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Delete a page footer
 * responses:
 *   "200":
 *     description: Deleted page footer.
 *     content:
 *       application/json:
 *         schema:
 *           x-zod-schema:
 *             module: "@hacado/types/pages"
 *             export: pageFooterResponseSchema
 *           x-zod-component: PageFooterResponse
 *   "404":
 *     description: Not found.
 *   "500":
 *     description: The operation failed.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/pages/footers/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/pages/footers/[id]")("DELETE");
  const permission = await requirePermission("page", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      pageFooterId: id,
    },
    "Processing page footer delete request",
  );

  logger.debug(
    {
      pageFooterId: id,
    },
    "Deleting page footer",
  );

  const actor = await getActor();
  try {
    const footer = await servicesContainer.pagesService.deletePageFooter(
      id,
      actor,
    );

    if (!footer) {
      logger.warn({ pageFooterId: id }, "Page footer not found for deletion");
      return NextResponse.json(
        {
          success: false,
          error: "Page footer not found",
          code: "page_footer_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        pageFooterId: id,
        pageFooterName: footer.name,
      },
      "Page footer deleted successfully",
    );

    return NextResponse.json(footer);
  } catch (error: any) {
    logger.error(
      {
        pageFooterId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to delete page footer",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete page footer",
        code: "delete_page_footer_failed",
      },
      { status: 500 },
    );
  }
}
