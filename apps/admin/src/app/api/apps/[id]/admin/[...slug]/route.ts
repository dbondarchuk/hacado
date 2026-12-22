import { getActor, getServicesContainer, getSession } from "@/app/utils";
import { assertCanAccessConnectedApp } from "@/lib/auth/app-access";
import { notifyOwnersAdminsPaymentDestinationChange } from "@/lib/auth/payment-destination-alert";
import {
  assertAndConsumeCritical,
  getSensitiveSessionContext,
  sensitiveErrorResponse,
} from "@/lib/auth/sensitive-action";
import { runWithAvoAgentDeps } from "@hacado/ai-avo";
import { withCatalogTarget } from "@hacado/app-store/utils";
import {
  APP_PROCESS_SSE_DONE,
  APP_PROCESS_SSE_ERROR,
  ConnectedAppRequestError,
  isAppProcessStream,
} from "@hacado/types/apps";
import { canInvokeAppProcess } from "@hacado/utils/app-access";
import { encodeSse, wantsEventStream } from "@hacado/utils/sse";
import { NextRequest, NextResponse } from "next/server";

async function dispatch(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]/admin/[...slug]">,
) {
  const { id, slug } = await params;
  try {
    const session = await getSession();
    const app = await assertCanAccessConnectedApp(id, session.user);
    const services = await getServicesContainer();
    const { connectedAppsService } = services;
    const permission = await connectedAppsService.getAdminCallPermission(
      id,
      slug,
      request.clone(),
    );

    if (
      !canInvokeAppProcess(
        session.user,
        withCatalogTarget(app).target,
        permission,
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden", code: "forbidden" },
        { status: 403 },
      );
    }

    const critical = await connectedAppsService.getAdminCallCriticalGrant(
      id,
      slug,
      request.clone(),
    );

    if (critical) {
      await assertAndConsumeCritical({
        action: critical.action,
        resourceId: critical.resourceId || id,
      });
    }

    const actor = await getActor();
    let withAgents = <T>(fn: () => T): T => fn();
    if (slug.join("/") === "ai/generate") {
      const { createAvoAgentToolDeps } = await import(
        "@/lib/avo/specialist-agents"
      );

      const agentDeps = createAvoAgentToolDeps({
        requestId: request.headers.get("x-avo-request-id") ?? undefined,
        services,
        user: session.user,
        actor,
        organizationId: session.user.organizationId,
      });

      withAgents = (fn) => runWithAvoAgentDeps(agentDeps, fn);
    }

    const result = await withAgents(() =>
      connectedAppsService.processAdminCall(
        id,
        slug,
        request,
        session.user,
        actor,
      ),
    );

    if (
      critical?.action === "payment-credentials-change" &&
      result instanceof Response &&
      result.ok
    ) {
      try {
        const ctx = await getSensitiveSessionContext();
        await notifyOwnersAdminsPaymentDestinationChange({
          organizationId: ctx.organizationId,
          organizationName: session.user.organizationName,
          action: critical.action,
          appName: app.name,
          actorName: session.user.name,
          actorEmail: session.user.email,
          ip: ctx.ip,
        });
      } catch (error) {
        console.warn("Failed to send payment destination alert", {
          appId: id,
          error,
        });
      }
    }

    if (isAppProcessStream(result)) {
      if (!wantsEventStream(request.headers.get("accept"))) {
        const data = await withAgents(() =>
          result.run({ emit: () => undefined, signal: request.signal }),
        );

        return NextResponse.json(data ?? null);
      }

      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const send = (event: string, data?: unknown) => {
            if (!request.signal.aborted) {
              controller.enqueue(encodeSse(event, data));
            }
          };

          try {
            const data = await withAgents(() =>
              result.run({ emit: send, signal: request.signal }),
            );

            send(APP_PROCESS_SSE_DONE, { data });
          } catch (error: unknown) {
            if (
              !request.signal.aborted &&
              !(error instanceof Error && error.name === "AbortError")
            ) {
              send(
                APP_PROCESS_SSE_ERROR,
                error instanceof ConnectedAppRequestError
                  ? {
                      message: error.message,
                      code: error.code,
                      data: error.data,
                    }
                  : {
                      message:
                        error instanceof Error
                          ? error.message
                          : "Failed to process app request",
                      code: "process_app_request_failed",
                    },
              );
            }
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    return (
      result ?? NextResponse.json({ error: "unknown_handler" }, { status: 404 })
    );
  } catch (error: unknown) {
    const sensitiveResponse = sensitiveErrorResponse(error);
    if (sensitiveResponse) return sensitiveResponse;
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

    if (
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      error.status === 403
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden", code: "forbidden" },
        { status: 403 },
      );
    }

    throw error;
  }
}

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app admin GET request
 * responses:
 *   default:
 *     description: App-specific response.
 */
export const GET = dispatch;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app admin POST request
 * responses:
 *   default:
 *     description: App-specific response.
 */
export const POST = dispatch;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app admin PUT request
 * responses:
 *   default:
 *     description: App-specific response.
 */
export const PUT = dispatch;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app admin PATCH request
 * responses:
 *   default:
 *     description: App-specific response.
 */
export const PATCH = dispatch;
/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Dispatch an app admin DELETE request
 * responses:
 *   default:
 *     description: App-specific response.
 */
export const DELETE = dispatch;
