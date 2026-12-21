import { getActor, getServicesContainer, getSession } from "@/app/utils";
import { getAccessibleConnectedApps } from "@/lib/auth/app-access";
import { sessionCanInstallApp } from "@/lib/billing/subscription-plan-access";
import { AvailableApps } from "@hacado/app-store";
import { getLoggerFactory } from "@hacado/logger";
import { BRAND_SETTINGS_UPGRADE_URL } from "@hacado/services/billing";
import type { SessionUser } from "@hacado/types/users";
import { canInstallApp } from "@hacado/utils/app-access";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

export const dynamic = "force-dynamic";

const createAppSchema = z.object({
  type: z.string("App type is required").min(1, "App type is required"),
});

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: List installed apps
 * responses:
 *   "200":
 *     description: Apps visible to the current user.
 *     content:
 *       application/json:
 *         schema:
 *           type: array
 *           items:
 *             $ref: "#/components/schemas/ConnectedAppResponse"
 *   "500":
 *     description: App operation failed.
 * x-hacado-components:
 *   ConnectedAppResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/apps"
 *       export: ConnectedApp
 *   ConnectedAppDataResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/apps"
 *       export: ConnectedAppData
 *   ConnectedAppUninstallResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/apps"
 *       export: ConnectedAppUninstallResult
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/apps")("GET");
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing apps API request",
  );

  try {
    const apps = await getAccessibleConnectedApps();

    logger.debug(
      {
        count: apps.length,
      },
      "Successfully retrieved apps",
    );

    return NextResponse.json(apps);
  } catch (error: any) {
    logger.error(
      {
        error: error?.message || error?.toString(),
      },
      "Failed to get apps",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get apps",
        code: "get_apps_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Install an app
 * description: App installation requires the appropriate permission and subscription plan.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - type
 *         properties:
 *           type:
 *             type: string
 *             minLength: 1
 * responses:
 *   "201":
 *     description: Installed app ID.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Installation is forbidden.
 *   "404":
 *     description: Unknown or hidden app.
 *   "500":
 *     description: App operation failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/apps")("POST");
  const body = await request.json();
  const servicesContainer = await getServicesContainer();
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized", code: "unauthorized" },
      { status: 401 },
    );
  }

  logger.debug(
    {
      appType: body.type,
    },
    "Creating new app",
  );

  const { data, error, success } = createAppSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid app creation request format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  const appDefinition = AvailableApps[data.type];
  if (!appDefinition || appDefinition.isHidden) {
    return NextResponse.json(
      { success: false, error: "Unknown app", code: "unknown_app" },
      { status: 404 },
    );
  }

  if (!canInstallApp(session.user as SessionUser, appDefinition)) {
    return NextResponse.json(
      { success: false, error: "Forbidden", code: "forbidden" },
      { status: 403 },
    );
  }

  if (!sessionCanInstallApp(session, data.type)) {
    return NextResponse.json(
      {
        success: false,
        code: "subscription_upgrade_required",
        message: "This app requires a Solo subscription.",
        settingsUrl: BRAND_SETTINGS_UPGRADE_URL,
      },
      { status: 402 },
    );
  }

  try {
    const appId = await servicesContainer.connectedAppsService.createNewApp(
      data.type,
      session.user.memberId,
      await getActor(),
    );

    logger.debug(
      {
        appType: data.type,
        appId,
      },
      "New app created successfully",
    );

    return NextResponse.json(appId, { status: 201 });
  } catch (error: any) {
    logger.error(
      {
        appType: data.type,
        error: error?.message || error?.toString(),
      },
      "Failed to create app",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to create app",
        code: "create_app_failed",
      },
      { status: 500 },
    );
  }
}
