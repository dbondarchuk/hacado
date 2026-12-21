import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { bulkDeleteSchema } from "@hacado/api-sdk/admin/schemas/bulk-delete";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Catalog Addons
 * summary: Delete service addons
 * description: Requires the service delete permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/CatalogBulkDeleteInput"
 * responses:
 *   "200":
 *     description: Deleted.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           enum:
 *             - ok
 *   "400":
 *     description: Invalid request or missing required input.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission.
 *   "500":
 *     description: The operation failed.
 * x-hacado-components:
 *   CatalogBulkDeleteInput:
 *     x-zod-schema:
 *       module: "@hacado/api-sdk/admin/schemas/bulk-delete"
 *       export: bulkDeleteSchema
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/catalog/addons/delete")("POST");
  const auth = await requirePermission("service", "delete", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const body = await request.json();

  logger.debug(
    {
      addonIds: body.ids,
      count: body.ids?.length || 0,
    },
    "Processing bulk delete service addons request",
  );

  const { data, error, success } = bulkDeleteSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid bulk delete request format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    await servicesContainer.catalogService.deleteAddons(data.ids, actor);

    logger.debug(
      {
        addonIds: data.ids,
        count: data.ids.length,
      },
      "Service addons deleted successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        addonIds: data.ids,
        count: data.ids.length,
        error: error?.message || error?.toString(),
      },
      "Failed to delete service addons",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete service addons",
        code: "delete_service_addons_failed",
      },
      { status: 500 },
    );
  }
}
