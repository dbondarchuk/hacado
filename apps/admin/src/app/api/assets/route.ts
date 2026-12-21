import {
  getActor,
  getServicesContainer,
  getUser,
  getWebsiteUrl,
} from "@/app/utils";
import { requireCanReadAppointment } from "@/lib/auth/require-appointment-read";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { requirePermission } from "@/lib/auth/require-permission";
import { assetsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/assets";
import { getLoggerFactory } from "@hacado/logger";
import { UploadedFile } from "@hacado/types/assets";
import { AssetTotalSizeLimitReachedError } from "@hacado/types/billing";
import { fileNameToMimeType } from "@hacado/utils/assets";
import {
  buildAssetUrl,
  getAppointmentBucket,
  getCustomerBucket,
  PRIVATE_LIBRARY_ASSET_PREFIX,
  PUBLIC_ASSET_PREFIX,
} from "@hacado/utils/file";
import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";
import { v4 } from "uuid";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Assets
 * summary: List assets
 * description: Requires page read permission, or a customer or appointment filter the caller is permitted to read.
 * parameters:
 *   - name: page
 *     in: query
 *     description: One-based page number.
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     description: Page size.
 *     schema:
 *       type: integer
 *       default: 10
 *   - name: search
 *     in: query
 *     description: Search text.
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     description: JSON array of sort options.
 *     schema:
 *       type: string
 *   - name: accept
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: customerId
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: appointmentId
 *     in: query
 *     description: Comma-separated values.
 *     schema:
 *       type: string
 *   - name: isPrivate
 *     in: query
 *     description: Comma-separated true/false values; omitted returns both public and private assets.
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: A page of assets with URLs.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/UploadedAssetResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   AssetResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/assets"
 *       export: Asset
 *   UploadedAssetResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/assets"
 *       export: UploadedFile
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/assets")("GET");
  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing assets API request",
  );

  const params = assetsSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const search = params.search || undefined;
  const limit = params.limit;
  const sort = params.sort;

  const accept = params.accept || undefined;

  const customerIds = params.customerId || undefined;
  const appointmentIds = params.appointmentId || undefined;
  const user = await getUser();
  if (!hasPermission(user, "page", "read")) {
    if (customerIds?.length) {
      const permission = await requirePermission("customer", "read", logger);
      if (!permission.ok) return permission.response;
    } else if (appointmentIds?.length) {
      for (const id of appointmentIds) {
        const permission = await requireCanReadAppointment(id, logger);
        if (!permission.ok) return permission.response;
      }
    } else {
      const permission = await requirePermission("page", "read", logger);
      if (!permission.ok) return permission.response;
    }
  }

  // Omit / empty → no visibility filter (public + private). Selectors pass [false] for public-only.
  const isPrivate = params.isPrivate?.length ? params.isPrivate : undefined;

  const offset = (page - 1) * limit;

  logger.debug(
    {
      page,
      search,
      limit,
      sort,
      offset,
      isPrivate,
    },
    "Fetching assets with parameters",
  );

  const response = await servicesContainer.assetsService.getAssets({
    search,
    accept,
    limit,
    sort,
    offset,
    customerId: customerIds,
    appointmentId: appointmentIds,
    isPrivate,
  });

  logger.debug(
    {
      total: response.total,
      count: response.items.length,
    },
    "Successfully retrieved assets",
  );

  const websiteUrl = await getWebsiteUrl();

  const items = response.items.map(
    (asset) =>
      ({
        ...asset,
        url: buildAssetUrl(websiteUrl, asset.filename),
        source: "assets",
      }) satisfies UploadedFile,
  );

  return NextResponse.json({ ...response, items });
}

/**
 * @openapi
 * tags:
 *   - Assets
 * summary: Upload an asset
 * description: Customer and appointment uploads require permission to update the associated records. Library uploads require page update permission. The destination is chosen from appointmentId, customerId, bucket, isPrivate, or the public library, in that order.
 * requestBody:
 *   required: true
 *   content:
 *     multipart/form-data:
 *       schema:
 *         type: object
 *         required:
 *           - file
 *         properties:
 *           file:
 *             type: string
 *             format: binary
 *           bucket:
 *             type: string
 *           appointmentId:
 *             type: string
 *           customerId:
 *             type: string
 *           isPrivate:
 *             type: string
 *             enum:
 *               - "true"
 *               - "false"
 *           description:
 *             type: string
 * responses:
 *   "201":
 *     description: Uploaded asset.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/UploadedAssetResponse"
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required for the associated record.
 *   "402":
 *     description: Asset storage limit reached.
 *   "403":
 *     description: Permission to update the associated record is required.
 *   "500":
 *     description: Asset operation failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI")("assets");
  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing assets upload request",
  );

  const formData = await request.formData();

  const file = formData.get("file");
  const explicitBucket = (formData.get("bucket") as string) || "";
  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      {
        success: false,
        error: "File is required",
        code: "missing_file",
      },
      { status: 400 },
    );
  }

  const fileType = fileNameToMimeType(file.name);

  const appointmentId = (formData.get("appointmentId") as string) ?? undefined;
  const customerId = (formData.get("customerId") as string) ?? undefined;
  const isPrivateFlag = formData.get("isPrivate") === "true";

  if (customerId) {
    const auth = await requirePermission("customer", "update", logger);
    if (!auth.ok) return auth.response;
  }

  if (appointmentId) {
    const auth = await requireCanUpdateAppointment(appointmentId, logger);
    if (!auth.ok) return auth.response;
  }

  if (!appointmentId && !customerId) {
    const auth = await requirePermission("page", "update", logger);
    if (!auth.ok) return auth.response;
  }

  let bucketPrefix = "";
  if (appointmentId) {
    bucketPrefix = `${getAppointmentBucket(appointmentId)}/`;
  } else if (customerId) {
    bucketPrefix = `${getCustomerBucket(customerId)}/`;
  } else if (explicitBucket) {
    bucketPrefix = `${explicitBucket.replace(/\/$/, "")}/`;
  } else if (isPrivateFlag) {
    bucketPrefix = PRIVATE_LIBRARY_ASSET_PREFIX;
  } else {
    // Library / builders default to public/
    bucketPrefix = PUBLIC_ASSET_PREFIX;
  }

  const actor = await getActor();
  try {
    const asset = await servicesContainer.assetsService.createAsset(
      {
        filename: `${bucketPrefix}${v4()}-${file.name}`,
        mimeType: fileType,
        description: (formData.get("description") as string) ?? undefined,
        appointmentId,
        customerId,
      },
      file,
      actor,
    );

    logger.debug(
      {
        filename: asset.filename,
        size: asset.size,
      },
      "Successfully uploaded asset",
    );

    const websiteUrl = await getWebsiteUrl();

    const uploadedFile: UploadedFile = {
      ...asset,
      url: buildAssetUrl(websiteUrl, asset.filename),
      source: "assets",
    };

    return NextResponse.json(uploadedFile, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof AssetTotalSizeLimitReachedError) {
      logger.warn(
        { limitBytes: error.limitBytes },
        "Asset total size limit reached",
      );

      return NextResponse.json(
        {
          success: false,
          code: error.code,
          message: error.message,
          limitBytes: error.limitBytes,
        },
        { status: 402 },
      );
    }

    logger.error(
      {
        filename: file.name,
        error: error instanceof Error ? error.message : String(error),
      },
      "Failed to upload asset",
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to upload asset",
        code: "upload_asset_failed",
      },
      { status: 500 },
    );
  }
}
