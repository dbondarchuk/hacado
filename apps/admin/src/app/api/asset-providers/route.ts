import { getServicesContainer, getSession, getWebsiteUrl } from "@/app/utils";
import { getLoggerFactory } from "@hacado/logger";
import { AssetProvidersService } from "@hacado/services/asset-providers";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Asset Providers
 * summary: List asset providers
 * parameters:
 *   - name: onlyAssets
 *     in: query
 *     schema:
 *       type: string
 *       enum:
 *         - "0"
 *         - "1"
 *     description: Set to 1 to limit results to the asset library.
 *   - name: allowImages
 *     in: query
 *     schema:
 *       type: string
 *       enum:
 *         - "0"
 *         - "1"
 *     description: Set to 0 to exclude image providers.
 *   - name: allowVideos
 *     in: query
 *     schema:
 *       type: string
 *       enum:
 *         - "0"
 *         - "1"
 *     description: Set to 0 to exclude video providers.
 * responses:
 *   "200":
 *     description: Available providers.
 *     content:
 *       application/json:
 *         schema:
 *           type: array
 *           items:
 *             $ref: "#/components/schemas/AssetProvider"
 *   "401":
 *     description: Authentication required.
 * x-hacado-components:
 *   AssetProvider:
 *     x-typescript-schema:
 *       module: "@hacado/types/apps"
 *       export: AssetProviderDescribe
 *   AssetProviderItem:
 *     x-typescript-schema:
 *       module: "@hacado/types/apps"
 *       export: AssetProviderItem
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/asset-providers")("GET");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const onlyAssets = searchParams.get("onlyAssets") === "1";
  const allowImages = searchParams.get("allowImages") !== "0";
  const allowVideos = searchParams.get("allowVideos") !== "0";

  const servicesContainer = await getServicesContainer();
  const websiteUrl = await getWebsiteUrl();
  const providers = new AssetProvidersService(
    servicesContainer.assetsService,
    servicesContainer.stockMediaProvider,
    servicesContainer.connectedAppsService,
    websiteUrl,
  );

  logger.debug({ onlyAssets, allowImages, allowVideos }, "Listing providers");

  const items = await providers.listProviders({
    onlyAssets,
    allowImages,
    allowVideos,
  });

  return NextResponse.json(items);
}
