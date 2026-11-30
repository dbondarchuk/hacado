import { getActor, getServicesContainer, getWebsiteUrl } from "@/app/utils";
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
import { NextRequest, NextResponse } from "next/server";
import { v4 } from "uuid";

export const dynamic = "force-dynamic";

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
