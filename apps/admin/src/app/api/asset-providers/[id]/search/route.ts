import { getServicesContainer, getSession, getWebsiteUrl } from "@/app/utils";
import { getLoggerFactory } from "@hacado/logger";
import { AssetProvidersService } from "@hacado/services/asset-providers";
import type { AssetMediaType } from "@hacado/types/apps";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/asset-providers/[id]/search">,
) {
  const logger = getLoggerFactory("AdminAPI/asset-providers/search")("GET");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const providerId = decodeURIComponent(id);
  const searchParams = request.nextUrl.searchParams;
  const mediaType: AssetMediaType =
    searchParams.get("type") === "video" ? "video" : "photo";

  const query = searchParams.get("query") ?? undefined;
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(
    80,
    Math.max(1, parseInt(searchParams.get("limit") || "24", 10) || 24),
  );

  const allowPrivate = searchParams.get("allowPrivate") === "1";
  const accept = searchParams.getAll("accept").filter(Boolean);

  const servicesContainer = await getServicesContainer();
  const websiteUrl = await getWebsiteUrl();
  const providers = new AssetProvidersService(
    servicesContainer.assetsService,
    servicesContainer.stockMediaProvider,
    servicesContainer.connectedAppsService,
    websiteUrl,
    { accept: accept.length ? accept : undefined, allowPrivate },
  );

  logger.debug(
    { providerId, mediaType, query, page, limit },
    "Searching asset provider",
  );

  try {
    const result = await providers.search(providerId, {
      query,
      mediaType,
      page,
      perPage: limit,
    });

    return NextResponse.json(result);
  } catch (error) {
    logger.error({ error, providerId }, "Asset provider search failed");
    return NextResponse.json(
      { error: "Failed to search asset provider" },
      { status: 502 },
    );
  }
}
