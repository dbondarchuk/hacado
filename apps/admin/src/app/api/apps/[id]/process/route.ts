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
import { getLoggerFactory } from "@hacado/logger";
import {
  APP_PROCESS_SSE_DONE,
  APP_PROCESS_SSE_ERROR,
  ConnectedAppRequestError,
  isAppProcessStream,
  type AppProcessSseErrorPayload,
} from "@hacado/types/apps";
import { canInvokeAppProcess } from "@hacado/utils/app-access";
import { parseJSON } from "@hacado/utils/fetch-with-json";
import { encodeSse, wantsEventStream } from "@hacado/utils/sse";
import { NextRequest, NextResponse } from "next/server";

function isEditorAiRequest(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;

  const type = (body as { type?: unknown }).type;

  return typeof type === "string" && type.endsWith("-ai-generate");
}

function toSseErrorPayload(error: unknown): AppProcessSseErrorPayload {
  if (error instanceof ConnectedAppRequestError) {
    return {
      message: error.message,
      code: error.code,
      data: error.data,
    };
  }

  return {
    message:
      error instanceof Error ? error.message : "Failed to process app request",
    code: "process_app_request_failed",
  };
}

/**
 * @openapi
 * tags:
 *   - Apps
 * summary: Process an installed app request
 * description: Dispatches the JSON request to an installed app. App access and action-specific permissions are required. Company apps without an action-specific policy require company app management permission. Sensitive actions can require an additional critical-action grant. Refer to the app's API reference, such as the [Forms API reference](/docs/apps/forms/api-reference). Streaming actions return server-sent events when Accept is text/event-stream; otherwise the stream is drained and its result returned as JSON.
 * parameters:
 *   - name: Accept
 *     in: header
 *     schema:
 *       type: string
 *     description: Use text/event-stream to receive events for streaming app actions.
 * requestBody:
 *   description: App-specific JSON input.
 *   content:
 *     application/json:
 *       schema: {}
 * responses:
 *   "200":
 *     description: App-specific result or event stream.
 *     content:
 *       application/json:
 *         schema: {}
 *       text/event-stream:
 *         schema:
 *           type: string
 *   "403":
 *     description: The user cannot access the app or complete the requested action.
 *   "500":
 *     description: App request processing failed.
 *   default:
 *     description: App-specific or sensitive-action error.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/apps/[id]/process">,
) {
  const logger = getLoggerFactory("AdminAPI/apps/[id]/process")("POST");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  const body = parseJSON((await request.text()) ?? "");
  const preferSse = wantsEventStream(request.headers.get("accept"));

  logger.debug(
    {
      appId: id,
      hasData: !!body,
      preferSse,
    },
    "Processing app request",
  );

  try {
    const session = await getSession();
    const app = await assertCanAccessConnectedApp(id, session.user);
    const permission =
      await servicesContainer.connectedAppsService.getProcessPermission(
        id,
        body,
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

    const critical =
      await servicesContainer.connectedAppsService.getProcessCriticalGrant(
        id,
        body,
      );

    if (critical) {
      await assertAndConsumeCritical({
        action: critical.action,
        resourceId: critical.resourceId || id,
      });
    }

    const actor = await getActor();
    const run = () =>
      servicesContainer.connectedAppsService.processRequest(
        id,
        body,
        request,
        session.user,
        actor,
      );

    let withAgents = <T>(fn: () => T): T => fn();

    if (isEditorAiRequest(body)) {
      const { createAvoAgentToolDeps } = await import(
        "@/lib/avo/specialist-agents"
      );

      const agentDeps = createAvoAgentToolDeps({
        requestId: request.headers.get("x-avo-request-id") ?? undefined,
        services: servicesContainer,
        user: session.user,
        actor,
        organizationId: session.user.organizationId,
      });

      withAgents = (fn) => runWithAvoAgentDeps(agentDeps, fn);
    }

    const result = await withAgents(run);

    if (critical && critical.action === "payment-credentials-change") {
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
      } catch (notifyError) {
        logger.warn(
          { err: notifyError, appId: id },
          "Failed to send payment destination alert",
        );
      }
    }

    if (isAppProcessStream(result)) {
      if (preferSse) {
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (event: string, data?: unknown) => {
              if (request.signal.aborted) return;

              controller.enqueue(encodeSse(event, data));
            };

            try {
              const data = await withAgents(() =>
                result.run({
                  emit: send,
                  signal: request.signal,
                }),
              );

              if (!request.signal.aborted) {
                send(APP_PROCESS_SSE_DONE, { data });
              }
            } catch (error) {
              if (
                (error instanceof DOMException &&
                  error.name === "AbortError") ||
                (error instanceof Error && error.name === "AbortError") ||
                request.signal.aborted
              ) {
                return;
              }

              logger.error(
                {
                  appId: id,
                  error: error instanceof Error ? error.message : String(error),
                },
                "Failed to process app SSE request",
              );

              send(APP_PROCESS_SSE_ERROR, toSseErrorPayload(error));
            } finally {
              controller.close();
            }
          },
          cancel() {
            // Client disconnect — AbortSignal on the request handles cancel.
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

      const data = await withAgents(() =>
        result.run({
          emit: () => undefined,
          signal: request.signal,
        }),
      );

      logger.debug(
        {
          appId: id,
          hasData: !!body,
        },
        "App request processed (stream drained as JSON)",
      );

      return NextResponse.json(data ?? null);
    }

    logger.debug(
      {
        appId: id,
        hasData: !!body,
      },
      "App request processed",
    );

    return NextResponse.json(result ?? null);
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
        hasData: !!body,
        error: error?.message || error?.toString(),
      },
      "Failed to process app request",
    );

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

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to process app request",
        code: "process_app_request_failed",
      },
      { status: 500 },
    );
  }
}
