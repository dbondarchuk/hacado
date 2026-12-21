import { getActor, getServicesContainer } from "@/app/utils";
import { requireAssetAccess } from "@/lib/auth/require-asset-access";
import { bulkDeleteSchema } from "@hacado/api-sdk/admin/schemas/bulk-delete";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Assets
 * summary: Delete selected assets
 * description: Customer assets require customer update permission. Appointment assets require appointment update permission and access to the appointment.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/AssetBulkDeleteInput"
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
 *   "401":
 *     description: Authentication required for the associated record.
 *   "403":
 *     description: Permission to update the associated record is required.
 *   "500":
 *     description: Asset operation failed.
 * x-hacado-components:
 *   AssetBulkDeleteInput:
 *     x-zod-schema:
 *       module: "@hacado/api-sdk/admin/schemas/bulk-delete"
 *       export: bulkDeleteSchema
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/assets/delete")("POST");
  const servicesContainer = await getServicesContainer();
  const body = await request.json();

  logger.debug(
    {
      assetIds: body.ids,
      count: body.ids?.length || 0,
    },
    "Processing bulk delete assets request",
  );

  const { data, error, success } = bulkDeleteSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid bulk delete request format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  const assets = await Promise.all(
    data.ids.map((id) => servicesContainer.assetsService.getAsset(id)),
  );

  const found = assets.filter((asset): asset is NonNullable<typeof asset> =>
    Boolean(asset),
  );

  for (const asset of found) {
    const auth = await requireAssetAccess(asset, "update", logger);
    if (!auth.ok) return auth.response;
  }

  const actor = await getActor();
  try {
    await servicesContainer.assetsService.deleteAssets(data.ids, actor);

    logger.debug(
      {
        assetIds: data.ids,
        count: data.ids.length,
      },
      "Assets deleted successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        assetIds: data.ids,
        count: data.ids.length,
        error: error?.message || error?.toString(),
      },
      "Failed to delete assets",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete assets",
        code: "delete_assets_failed",
      },
      { status: 500 },
    );
  }
}
