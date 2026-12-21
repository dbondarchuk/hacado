import { getActor, getServicesContainer, getUser } from "@/app/utils";
import {
  assertCanAccessConnectedApp,
  getOwnerMemberIds,
} from "@/lib/auth/app-access";
import { notifyOwnersAdminsPaymentDestinationChange } from "@/lib/auth/payment-destination-alert";
import {
  assertAndConsumeCritical,
  getSensitiveSessionContext,
  sensitiveErrorResponse,
} from "@/lib/auth/sensitive-action";
import { appRequiresSensitiveGrant } from "@/lib/auth/sensitive-app-gates";
import { withCatalogTarget } from "@hacado/app-store/utils";
import { getLoggerFactory } from "@hacado/logger";
import { canUninstallConnectedApp } from "@hacado/utils/app-access";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Get an installed app
 * description: Checks access to the connected app.
 * responses:
 *   "200":
 *     description: App metadata. Configuration and credentials are not included.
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
  { params }: RouteContext<"/api/apps/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/[id]")("GET");
  const { id } = await params;

  logger.debug(
    {
      appId: id,
    },
    "Getting app by ID",
  );

  try {
    const app = await assertCanAccessConnectedApp(id);

    logger.debug(
      {
        appId: id,
        appName: app.name,
      },
      "Successfully retrieved app",
    );

    return NextResponse.json(app ?? null);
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
      "Failed to get app",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get app",
        code: "get_app_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Uninstall an app
 * description: Checks app access and uninstall permissions. Certain sensitive integrations require a critical-action grant.
 * responses:
 *   "200":
 *     description: Uninstall result.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/ConnectedAppUninstallResponse"
 *   "403":
 *     description: Uninstall is forbidden.
 *   "405":
 *     description: The app's uninstall check blocked removal.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/ConnectedAppUninstallResponse"
 *   "500":
 *     description: App operation failed.
 *   default:
 *     description: Sensitive-action error.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/[id]")("DELETE");
  const servicesContainer = await getServicesContainer();
  const user = await getUser();
  const { id } = await params;

  logger.debug(
    {
      appId: id,
    },
    "Deleting app",
  );

  try {
    const [app, ownerMemberIds] = await Promise.all([
      assertCanAccessConnectedApp(id, user),
      getOwnerMemberIds(),
    ]);

    if (
      !canUninstallConnectedApp(user, withCatalogTarget(app), ownerMemberIds)
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden", code: "forbidden" },
        { status: 403 },
      );
    }

    const disconnectAction = appRequiresSensitiveGrant(app.name, "disconnect");

    if (disconnectAction) {
      // operationId keeps the grant usable if uninstall is blocked and retried.
      await assertAndConsumeCritical({
        action: disconnectAction,
        resourceId: id,
        operationId: `${disconnectAction}:${id}`,
      });
    }

    const result = await servicesContainer.connectedAppsService.deleteApp(
      id,
      await getActor(),
    );

    if (result.success) {
      logger.debug({ appId: id, result }, "App deleted successfully");

      if (disconnectAction) {
        try {
          const ctx = await getSensitiveSessionContext();
          await notifyOwnersAdminsPaymentDestinationChange({
            organizationId: ctx.organizationId,
            organizationName: user.organizationName,
            action: disconnectAction,
            appName: app.name,
            actorName: user.name,
            actorEmail: user.email,
            ip: ctx.ip,
          });
        } catch (notifyError) {
          logger.warn(
            { err: notifyError, appId: id },
            "Failed to send payment destination alert",
          );
        }
      }
    } else {
      logger.warn(
        { appId: id, result },
        "App delete blocked by uninstall check",
      );
    }

    return NextResponse.json(result, { status: result.success ? 200 : 405 });
  } catch (error: any) {
    const sensitiveResponse = sensitiveErrorResponse(error);

    if (sensitiveResponse) return sensitiveResponse;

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
      "Failed to delete app",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete app",
        code: "delete_app_failed",
      },
      { status: 500 },
    );
  }
}
