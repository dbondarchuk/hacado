import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { bulkDeleteSchema } from "@hacado/api-sdk/admin/schemas/bulk-delete";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Delete page footers
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/PageBulkDeleteInput"
 * responses:
 *   "200":
 *     description: Deleted.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request.
 *   "500":
 *     description: The operation failed.
 * x-hacado-components:
 *   PageBulkDeleteInput:
 *     x-zod-schema:
 *       module: "@hacado/api-sdk/admin/schemas/bulk-delete"
 *       export: bulkDeleteSchema
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/pages/footers/delete")("POST");
  const permission = await requirePermission("page", "update", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing page footers bulk delete request",
  );

  const body = await request.json();

  const { data, error, success } = bulkDeleteSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid bulk delete request format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      ids: data.ids,
    },
    "Deleting page footers",
  );

  const actor = await getActor();
  try {
    await servicesContainer.pagesService.deletePageFooters(data.ids, actor);

    logger.debug(
      {
        ids: data.ids,
      },
      "Page footers deleted successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        ids: data.ids,
        error: error?.message || error?.toString(),
      },
      "Failed to delete page footers",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete page footers",
        code: "delete_page_footers_failed",
      },
      { status: 500 },
    );
  }
}
