import { getActor, getServicesContainer, getSession } from "@/app/utils";
import { assertCanAccessConnectedApp } from "@/lib/auth/app-access";
import { appStatusUpdateSchema } from "@/lib/auth/app-status-schema";
import { withCatalogTarget } from "@hacado/app-store/utils";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Get installed app status
 * description: Checks access to the connected app.
 * responses:
 *   "200":
 *     description: Installed app record.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/ConnectedAppResponse"
 *   "403":
 *     description: App access is forbidden.
 *   "500":
 *     description: App operation failed.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]/status">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/[id]/status")("GET");
  const { id } = await params;

  logger.debug(
    {
      appId: id,
    },
    "Getting app status",
  );

  try {
    const app = await assertCanAccessConnectedApp(id);

    logger.debug(
      {
        appId: id,
        status: app?.status,
      },
      "App status retrieved",
    );

    return NextResponse.json(app);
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
      "Failed to get app status",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get app status",
        code: "get_app_status_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Update installed app status
 * description: Updates status and statusText only. Company apps require company app management permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         properties:
 *           status:
 *             type: string
 *             enum: [pending, connected, failed]
 *           statusText:
 *             anyOf:
 *               - type: string
 *               - type: object
 *                 required:
 *                   - key
 *                 properties:
 *                   key:
 *                     type: string
 *                   args:
 *                     type: object
 *                     additionalProperties: true
 *                 additionalProperties: false
 *         required: [status, statusText]
 *         additionalProperties: false
 * responses:
 *   "200":
 *     description: Updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "403":
 *     description: App access is forbidden.
 *   "400":
 *     description: Invalid status, status text, or an unsupported field.
 *   "500":
 *     description: App operation failed.
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]/status">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/[id]/status")("PUT");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;
  const parsed = appStatusUpdateSchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid app status",
        code: "invalid_app_status",
      },
      { status: 400 },
    );
  }

  const body = parsed.data;

  logger.debug(
    {
      appId: id,
      status: body.status,
      statusText: body.statusText,
    },
    "Setting app status",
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

    await servicesContainer.connectedAppsService.updateApp(
      id,
      body,
      undefined,
      await getActor(),
    );

    logger.debug(
      {
        appId: id,
        status: body.status,
        statusText: body.statusText,
      },
      "App status updated",
    );

    return NextResponse.json(okStatus);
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
        status: body.status,
        statusText: body.statusText,
        error: error?.message || error?.toString(),
      },
      "Failed to set app status",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to set app status",
        code: "set_app_status_failed",
      },
      { status: 500 },
    );
  }
}
