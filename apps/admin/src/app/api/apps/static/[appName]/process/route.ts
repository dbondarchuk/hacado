import { getServicesContainer, getSession } from "@/app/utils";
import { AvailableApps } from "@hacado/app-store";
import { getLoggerFactory } from "@hacado/logger";
import {
  hasPermission,
  meetsRequiredPermission,
} from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Process a static app request
 * description: Forwards a JSON request to the named static app. Inputs and results depend on the app.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema: {}
 * responses:
 *   "200":
 *     description: App-specific result.
 *     content:
 *       application/json:
 *         schema: {}
 *   "500":
 *     description: App operation failed.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/static/[appName]/process">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/static/[appName]/process")(
    "POST",
  );

  const servicesContainer = await getServicesContainer();
  const { appName } = await params;
  const body = await request.json();

  logger.debug(
    {
      appName,
      hasData: !!body,
    },
    "Processing static app request",
  );

  try {
    const session = await getSession();
    const app = AvailableApps[appName];
    if (
      !app ||
      !meetsRequiredPermission(session.user, app.requiredPermission) ||
      !hasPermission(
        session.user,
        "app",
        app.target === "company" ? "useCompany" : "useUser",
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden", code: "forbidden" },
        { status: 403 },
      );
    }

    const result =
      await servicesContainer.connectedAppsService.processStaticRequest(
        appName,
        body,
        request,
        session.user,
      );

    logger.debug(
      {
        appName,
        hasData: !!body,
      },
      "Static app request processed",
    );

    return NextResponse.json(result);
  } catch (error: any) {
    logger.error(
      {
        appName,
        hasData: !!body,
        error: error?.message || error?.toString(),
      },
      "Failed to process static app request",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to process static app request",
        code: "process_static_app_request_failed",
      },
      { status: 500 },
    );
  }
}
