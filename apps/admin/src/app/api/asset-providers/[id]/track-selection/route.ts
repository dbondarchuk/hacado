import { getServicesContainer, getSession, getWebsiteUrl } from "@/app/utils";
import { getLoggerFactory } from "@hacado/logger";
import { AssetProvidersService } from "@hacado/services/asset-providers";
import type { AssetProviderItem } from "@hacado/types/apps";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/asset-providers/[id]/track-selection">,
) {
  const logger = getLoggerFactory("AdminAPI/asset-providers/track-selection")(
    "POST",
  );

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const providerId = decodeURIComponent(id);
  const body = (await request.json().catch(() => null)) as {
    item?: AssetProviderItem;
  } | null;

  if (!body?.item) {
    return NextResponse.json({ error: "item is required" }, { status: 400 });
  }

  const servicesContainer = await getServicesContainer();
  const websiteUrl = await getWebsiteUrl();
  const providers = new AssetProvidersService(
    servicesContainer.assetsService,
    servicesContainer.stockMediaProvider,
    servicesContainer.connectedAppsService,
    websiteUrl,
  );

  logger.debug({ providerId, itemId: body.item.id }, "Tracking selection");

  try {
    await providers.trackSelection(providerId, body.item);
    return NextResponse.json({ ok: true as const });
  } catch (error) {
    logger.error({ error, providerId }, "Track selection failed");
    return NextResponse.json(
      { error: "Failed to track selection" },
      { status: 502 },
    );
  }
}
