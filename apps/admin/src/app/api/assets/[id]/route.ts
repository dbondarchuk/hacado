import { getActor, getServicesContainer, getWebsiteUrl } from "@/app/utils";
import { requireAssetAccess } from "@/lib/auth/require-asset-access";
import { AppLogger, getLoggerFactory } from "@hacado/logger";
import { assetUpdateSchema, UploadedFile } from "@hacado/types/assets";
import { okStatus } from "@hacado/types/general";
import { buildAssetUrl } from "@hacado/utils/file";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Assets
 * summary: Get an asset
 * responses:
 *   "200":
 *     description: Asset with URL.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/UploadedAssetResponse"
 *   "404":
 *     description: Asset not found.
 *   "500":
 *     description: Asset operation failed.
 * x-hacado-components:
 *   AssetUpdateInput:
 *     x-zod-schema:
 *       module: "@hacado/types/assets"
 *       export: assetUpdateSchema
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/assets/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/assets/[id]")("GET");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      assetId: id,
    },
    "Getting asset by ID",
  );

  try {
    const asset = await servicesContainer.assetsService.getAsset(id);

    if (!asset) {
      logger.warn({ assetId: id }, "Asset not found");
      return NextResponse.json(
        {
          success: false,
          error: "Asset not found",
          code: "asset_not_found",
        },
        { status: 404 },
      );
    }

    const permission = await requireAssetAccess(asset, "read", logger);
    if (!permission.ok) return permission.response;

    logger.debug(
      {
        assetId: id,
        filename: asset.filename,
        mimeType: asset.mimeType,
      },
      "Successfully retrieved asset",
    );

    const websiteUrl = await getWebsiteUrl();

    const uploadedFile: UploadedFile = {
      ...asset,
      url: buildAssetUrl(websiteUrl, asset.filename),
      source: "assets",
    };

    return NextResponse.json(uploadedFile);
  } catch (error: any) {
    logger.error(
      {
        assetId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to get asset",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get asset",
        code: "get_asset_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Assets
 * summary: Update an asset
 * description: Customer assets require customer update permission. Appointment assets require appointment update permission and access to the appointment.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/AssetUpdateInput"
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
 *   "401":
 *     description: Authentication required for the associated record.
 *   "403":
 *     description: Permission to update the associated record is required.
 *   "404":
 *     description: Asset not found.
 *   "500":
 *     description: Asset operation failed.
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<"/api/assets/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/assets/[id]")("PATCH");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;
  const body = await request.json();
  const { data, error, success } = assetUpdateSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid asset update request format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  logger.debug(
    {
      assetId: id,
      hasDescription: !!body.description,
    },
    "Updating asset",
  );

  const existing = await servicesContainer.assetsService.getAsset(id);
  if (!existing) {
    return NextResponse.json(
      {
        success: false,
        error: "Asset not found",
        code: "asset_not_found",
      },
      { status: 404 },
    );
  }

  const mutateAuth = await assertCanMutateAsset(existing, logger);
  if (!mutateAuth.ok) return mutateAuth.response;

  if (data.customerId || data.appointmentId) {
    const targetAuth = await requireAssetAccess(data, "update", logger);
    if (!targetAuth.ok) return targetAuth.response;
  }

  const actor = await getActor();
  try {
    await servicesContainer.assetsService.updateAsset(id, data, actor);

    logger.debug(
      {
        assetId: id,
      },
      "Asset updated successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        assetId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to update asset",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to update asset",
        code: "update_asset_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Assets
 * summary: Delete an asset
 * description: Customer assets require customer update permission. Appointment assets require appointment update permission and access to the appointment.
 * responses:
 *   "200":
 *     description: Deleted asset.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/AssetResponse"
 *   "401":
 *     description: Authentication required for the associated record.
 *   "403":
 *     description: Permission to update the associated record is required.
 *   "404":
 *     description: Asset not found.
 *   "500":
 *     description: Asset operation failed.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/assets/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/assets/[id]")("DELETE");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      assetId: id,
    },
    "Deleting asset",
  );

  const existing = await servicesContainer.assetsService.getAsset(id);
  if (!existing) {
    logger.warn({ assetId: id }, "Asset not found for deletion");
    return NextResponse.json(
      {
        success: false,
        error: "Asset not found",
        code: "asset_not_found",
      },
      { status: 404 },
    );
  }

  const mutateAuth = await assertCanMutateAsset(existing, logger);
  if (!mutateAuth.ok) return mutateAuth.response;

  const actor = await getActor();
  try {
    const asset = await servicesContainer.assetsService.deleteAsset(id, actor);

    if (!asset) {
      logger.warn({ assetId: id }, "Asset not found for deletion");
      return NextResponse.json(
        {
          success: false,
          error: "Asset not found",
          code: "asset_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        assetId: id,
        filename: asset.filename,
      },
      "Asset deleted successfully",
    );

    return NextResponse.json(asset);
  } catch (error: any) {
    logger.error(
      {
        assetId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to delete asset",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete asset",
        code: "delete_asset_failed",
      },
      { status: 500 },
    );
  }
}

async function assertCanMutateAsset(
  asset: { customerId?: string; appointmentId?: string },
  logger: AppLogger,
) {
  return requireAssetAccess(asset, "update", logger);
}
