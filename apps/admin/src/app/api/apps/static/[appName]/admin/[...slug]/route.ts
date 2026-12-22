import { getServicesContainer, getSession } from "@/app/utils";
import { AvailableApps } from "@hacado/app-store";
import { ConnectedAppRequestError } from "@hacado/types/apps";
import {
  hasPermission,
  meetsRequiredPermission,
} from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

async function dispatch(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/static/[appName]/admin/[...slug]">,
) {
  const { appName, slug } = await params;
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

  try {
    const { connectedAppsService } = await getServicesContainer();
    return (
      (await connectedAppsService.processStaticAdminCall(
        appName,
        slug,
        request,
        session.user,
      )) ?? NextResponse.json({ error: "unknown_handler" }, { status: 404 })
    );
  } catch (error: unknown) {
    if (error instanceof ConnectedAppRequestError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code,
          data: error.data,
        },
        { status: error.status },
      );
    }

    throw error;
  }
}

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch a static app admin GET request
 * responses:
 *   default:
 *     description: App-specific response.
 */
export const GET = dispatch;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch a static app admin POST request
 * responses:
 *   default:
 *     description: App-specific response.
 */
export const POST = dispatch;
