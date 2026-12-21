import { getLoggerFactory } from "@hacado/logger";
import { CONNECTED_APPS_COLLECTION_NAME } from "@hacado/services/collections";
import { ServicesContainer } from "@hacado/services/container";
import { getDbConnection } from "@hacado/services/database";
import type { ConnectedAppData } from "@hacado/types/apps";
import { NextRequest, NextResponse } from "next/server";

const PAYMENT_OAUTH_APPS = new Set(["stripe", "square"]);

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Handle an app OAuth callback
 * description: Forwards the callback to the named app. Payment integration reconnects may require a previously issued OAuth reconnect allowance. API keys are not accepted on this non-API route.
 * parameters:
 *   - name: state
 *     in: query
 *     schema:
 *       type: string
 *     description: App ID; required for payment OAuth apps.
 * responses:
 *   "201":
 *     description: Callback processed; returns an HTML page that closes the window.
 *     content:
 *       text/html:
 *         schema:
 *           type: string
 *   "403":
 *     description: Payment OAuth state or reconnect allowance is missing or invalid.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/apps/oauth/[name]/redirect">,
) {
  const logger = getLoggerFactory("API/apps-oauth-redirect")("GET");
  const { name } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      appName: name,
    },
    "Processing OAuth redirect request",
  );

  const service = ServicesContainer("").connectedAppsService;
  try {
    const url = new URL(request.url);
    const appId = url.searchParams.get("state");

    if (PAYMENT_OAUTH_APPS.has(name)) {
      if (!appId) {
        logger.warn(
          { appName: name },
          "Payment OAuth redirect missing state; rejecting",
        );

        return new NextResponse(
          `<html><body>Invalid OAuth callback. Close this window and try again.</body></html>`,
          {
            status: 403,
            headers: { "content-type": "text/html" },
          },
        );
      }

      const db = await getDbConnection();
      const app = await db
        .collection<ConnectedAppData>(CONNECTED_APPS_COLLECTION_NAME)
        .findOne({ _id: appId as never });

      // Clients flip status to "pending" after login-url, so reconnect must be
      // detected by existing account — not status === "connected".
      const hasExistingAccount =
        !!app?.account &&
        typeof app.account === "object" &&
        Object.keys(app.account).length > 0;

      if (hasExistingAccount && app?.organizationId) {
        const organizationId = app.organizationId;
        const orgServices = ServicesContainer(organizationId);
        const consumed =
          await orgServices.sensitiveActionService.consumeOAuthReconnectAllow({
            organizationId,
            appId,
          });

        if (!consumed) {
          logger.warn(
            { appId, appName: name },
            "OAuth reconnect allow missing; rejecting redirect",
          );

          return new NextResponse(
            `<html><body>Reconnect verification expired. Close this window and try again.</body></html>`,
            {
              status: 403,
              headers: { "content-type": "text/html" },
            },
          );
        }

        // Re-check after consume so a concurrent disconnect can't use the allow.
        const fresh = await db
          .collection<ConnectedAppData>(CONNECTED_APPS_COLLECTION_NAME)
          .findOne({ _id: appId as never });

        const freshHasAccount =
          !!fresh?.account &&
          typeof fresh.account === "object" &&
          Object.keys(fresh.account).length > 0;

        if (!fresh || !fresh.organizationId || !freshHasAccount) {
          logger.warn(
            { appId, appName: name, status: fresh?.status },
            "App no longer present for reconnect after allow consume; rejecting",
          );

          return new NextResponse(
            `<html><body>Reconnect verification expired. Close this window and try again.</body></html>`,
            {
              status: 403,
              headers: { "content-type": "text/html" },
            },
          );
        }
      }
    }

    await service.processRedirect(name, request);

    logger.debug(
      {
        appName: name,
      },
      "Successfully processed OAuth redirect",
    );

    return new NextResponse(`<html><script>window.close()</script></html>`, {
      status: 201,
      headers: { "content-type": "text/html" },
    });
  } catch (error: any) {
    logger.error(
      {
        appName: name,
        error: error?.message || error?.toString(),
      },
      "Error processing OAuth redirect",
    );

    throw error;
  }
}
