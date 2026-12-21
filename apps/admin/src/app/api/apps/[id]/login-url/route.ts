import { getServicesContainer, getSession } from "@/app/utils";
import { assertCanAccessConnectedApp } from "@/lib/auth/app-access";
import {
  getSensitiveSessionContext,
  sensitiveErrorResponse,
  throwNeedsReauth,
} from "@/lib/auth/sensitive-action";
import { appRequiresSensitiveGrant } from "@/lib/auth/sensitive-app-gates";
import { withCatalogTarget } from "@hacado/app-store/utils";
import { getLoggerFactory } from "@hacado/logger";
import { SensitiveActionError } from "@hacado/types/auth/sensitive-action";
import { hasPermission } from "@hacado/utils/permissions";
import { canManageCriticalIntegrations } from "@hacado/utils/sensitive-action-authz";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Get an app login URL
 * description: Checks app access. Reconnecting certain sensitive integrations can require critical reauthentication and authorization to manage integrations.
 * responses:
 *   "200":
 *     description: The app-provided login URL.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *   "403":
 *     description: The sensitive integration action is forbidden.
 *   "500":
 *     description: Failed to get the login URL.
 *   default:
 *     description: Sensitive-action or app-specific error.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]/login-url">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/[id]/login-url")("GET");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      appId: id,
    },
    "Requesting app login URL",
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

    const loginUrlAction = appRequiresSensitiveGrant(app.name, "loginUrl");
    // Clients flip status to "pending" before calling login-url on reconnect.
    // Treat any gated app that already has an account as a reconnect, not
    // only status === "connected".
    const hasExistingAccount =
      !!app.account &&
      typeof app.account === "object" &&
      Object.keys(app.account).length > 0;

    const isReconnect =
      !!loginUrlAction && (app.status === "connected" || hasExistingAccount);

    if (isReconnect) {
      const ctx = await getSensitiveSessionContext();

      if (!canManageCriticalIntegrations(ctx.session.user)) {
        throw new SensitiveActionError("forbidden", 403);
      }

      const allowed =
        await servicesContainer.sensitiveActionService.hasOAuthReconnectAllow({
          organizationId: ctx.organizationId,
          appId: id,
        });

      if (!allowed) {
        await throwNeedsReauth({
          level: "critical",
          action: loginUrlAction,
          resourceId: id,
        });
      }
    }

    const loginUrl =
      await servicesContainer.connectedAppsService.requestLoginUrl(id);

    logger.debug(
      {
        appId: id,
        hasUrl: !!loginUrl,
      },
      "App login URL retrieved",
    );

    return NextResponse.json(loginUrl);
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
      "Failed to get app login URL",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get app login URL",
        code: "get_app_login_url_failed",
      },
      { status: 500 },
    );
  }
}
