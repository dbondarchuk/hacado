import { getServicesContainer, getSession } from "@/app/utils";
import { assertCanAccessConnectedApp } from "@/lib/auth/app-access";
import { withCatalogTarget } from "@hacado/app-store/utils";
import { getLoggerFactory } from "@hacado/logger";
import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Get installed app data
 * description: Checks app access. Company app configuration requires company app management permission. The data format is determined by the app and may be null.
 * responses:
 *   "200":
 *     description: App-specific data.
 *     content:
 *       application/json:
 *         schema: {}
 *   "500":
 *     description: App operation failed.
 *   "403":
 *     description: App configuration access is forbidden.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]/data">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/[id]/data")("GET");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      appId: id,
    },
    "Getting app data",
  );

  try {
    const session = await getSession();
    const app = await assertCanAccessConnectedApp(id, session.user);
    if (
      withCatalogTarget(app).target === "company" &&
      !hasPermission(session.user, "app", "useCompany")
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden", code: "forbidden" },
        { status: 403 },
      );
    }

    const appService =
      await servicesContainer.connectedAppsService.getAppService(id);

    let appData = appService.app.data;
    if (appService.service.processAppData && appData) {
      logger.debug(
        {
          appId: id,
          appName: appData.name,
        },
        "Processing app data by service",
      );

      appData = await appService.service.processAppData(appData);
    }

    logger.debug(
      {
        appId: id,
        hasData: !!appData,
      },
      "App data retrieved",
    );

    return NextResponse.json(appData ?? null);
  } catch (error: any) {
    if (error?.status === 403) {
      return NextResponse.json(
        { success: false, error: "Forbidden", code: "forbidden" },
        { status: 403 },
      );
    }

    logger.error(
      {
        appId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to get app data",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get app data",
        code: "get_app_data_failed",
      },
      { status: 500 },
    );
  }
}
