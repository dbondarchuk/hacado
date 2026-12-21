import {
  getActor,
  getOrganizationIdAndSlug,
  getServicesContainer,
  getSession,
} from "@/app/utils";
import { storeAvoTurn } from "@/lib/avo/conversation-messages";
import {
  getActiveConversation,
  saveActiveConversation,
  type StoredAvoMessage,
} from "@/lib/avo/conversation-store";
import { getInsightAccess } from "@/lib/avo/insight-access";
import { createInsightChatTools } from "@/lib/avo/insight-tools";
import { classifyAvoFailure } from "@/lib/avo/request-error";
import { createAvoAgentToolDeps } from "@/lib/avo/specialist-agents";
import {
  AVO_SSE_ASK_USER,
  AVO_SSE_DELTA,
  AVO_SSE_MEDIA,
  AVO_SSE_PROGRESS,
  AVO_SSE_PROPOSAL,
  runAvoOrchestrator,
  type AvoChatApiRequest,
  type AvoContext,
} from "@hacado/ai-avo";
import { checkRateLimit } from "@hacado/ai-core";
import { getLoggerFactory } from "@hacado/logger";
import { insightFactValues } from "@hacado/types/avo-insights";
import { canUseAvoInsights } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const RATE_LIMIT = Number(process.env.AI_RATE_LIMIT ?? 30);
const RATE_WINDOW_MS = Number(process.env.AI_RATE_WINDOW_MS ?? 60_000);

function encodeSse(event: string, data: unknown): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function createConversationId() {
  return globalThis.crypto?.randomUUID?.() ?? `avo-conversation-${Date.now()}`;
}

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Chat with Avo
 * description: Requires a nonempty message and context. Progress and the final result are streamed as server-sent events.
 * parameters:
 *   - name: x-avo-request-id
 *     in: header
 *     schema:
 *       type: string
 *     description: Optional request correlation ID.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         x-typescript-schema:
 *           module: "@hacado/ai-avo/contracts"
 *           export: AvoChatApiRequest
 *         x-typescript-component: AvoChatInput
 * responses:
 *   "200":
 *     description: Server-sent event stream; events include progress, result, and error.
 *     content:
 *       text/event-stream:
 *         schema:
 *           type: string
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "429":
 *     description: Rate limit exceeded.
 *   "500":
 *     description: Request failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/chat")("POST");
  const candidateId = request.headers.get("x-avo-request-id") ?? "";
  const requestId = /^[a-zA-Z0-9-]{1,100}$/.test(candidateId)
    ? candidateId
    : createConversationId();

  const startedAt = Date.now();

  logger.debug({ requestId }, "Avo chat request received");

  try {
    const session = await getSession();
    const user = session?.user;

    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { organizationId } = await getOrganizationIdAndSlug();
    const rate = checkRateLimit({
      key: `avo:${organizationId}:${user.id}`,
      limit: RATE_LIMIT,
      windowMs: RATE_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded", resetAt: rate.resetAt },
        { status: 429 },
      );
    }

    const body = (await request.json()) as Partial<AvoChatApiRequest>;

    if (!body.message?.trim() || !body.context) {
      return NextResponse.json(
        { error: "message and context are required" },
        { status: 400 },
      );
    }

    const services = await getServicesContainer();
    const actor = await getActor();
    const language = body.context.language ?? user.language ?? "en";
    const { timeZone } =
      await services.configurationService.getConfiguration("general");

    const agentDeps = createAvoAgentToolDeps({
      requestId,
      services,
      user,
      actor,
      organizationId,
      preparationOnly:
        body.context.surface === "avo-insights" ||
        body.context.entityType === "avo-insight",
    });

    const existing = await getActiveConversation(organizationId, user.id);
    const conversationId =
      body.conversationId?.trim() || existing?.id || createConversationId();

    logger.debug(
      {
        requestId,
        conversationId,
        organizationId,
        userId: user.id,
        surface: body.context.surface,
        historyCount: body.history?.length ?? 0,
        messageChars: body.message.length,
      },
      "Avo chat prepared",
    );

    const userMessage = body.message.trim();
    const requestContext: AvoContext = {
      ...body.context,
      // Always use the business timezone from org settings, not the browser.
      timeZone: timeZone || "UTC",
      nowIso: new Date().toISOString(),
      language,
    };

    if (requestContext.entityType === "avo-insight") {
      const { service, access } = await getInsightAccess();
      const insight = await service.get(
        requestContext.entityId ?? "",
        access,
        false,
        true,
      );

      requestContext.summary = {
        insightId: insight._id,
        detectorId: insight.detectorId,
        facts: insightFactValues(insight.facts),
        revision: insight.revision,
      };
    }

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          if (request.signal.aborted) return;

          controller.enqueue(encodeSse(event, data));
        };

        try {
          const message =
            body.replyToQuestion?.trim() && !userMessage.includes("?")
              ? `${userMessage}\n\n(Replying to: ${body.replyToQuestion.trim()})`
              : userMessage;

          const result = await runAvoOrchestrator({
            services,
            user,
            requestId,
            request: {
              organizationId,
              message,
              context: requestContext,
              history: body.history,
              actionId: body.actionId ?? requestContext.actionId,
              language,
            },
            agentDeps,
            insightTools: canUseAvoInsights(user)
              ? createInsightChatTools()
              : [],
            signal: request.signal,
            onEvent: (event: string, data: unknown) => {
              if (event !== AVO_SSE_DELTA) {
                logger.debug(
                  { requestId, conversationId, event },
                  "Avo stream event",
                );
              }

              if (
                event === AVO_SSE_PROGRESS ||
                event === AVO_SSE_DELTA ||
                event === AVO_SSE_ASK_USER ||
                event === AVO_SSE_PROPOSAL ||
                event === AVO_SSE_MEDIA
              ) {
                send(event, data);
              }
            },
          });

          const assistantText =
            result.status === "completed" || result.status === "off_topic"
              ? result.text
              : result.status === "waiting_for_user"
                ? (result.text ?? result.askUser.question)
                : "";

          const priorStored =
            existing?.id === conversationId ? existing.messages : [];

          const nextStored: StoredAvoMessage[] = storeAvoTurn(
            priorStored,
            {
              id:
                typeof body.userMessageId === "string" &&
                /^[a-zA-Z0-9-]{1,100}$/.test(body.userMessageId)
                  ? body.userMessageId
                  : createConversationId(),
              role: "user",
              content: message,
              createdAt: Date.now(),
            },
            {
              id: requestId,
              role: "assistant",
              content: assistantText,
              durationMs: Date.now() - startedAt,
              askUser:
                result.status === "waiting_for_user" ? result.askUser : null,
              proposals:
                result.status === "completed" ||
                result.status === "waiting_for_user"
                  ? result.proposals
                  : undefined,
              createdAt: Date.now(),
            },
          );

          await saveActiveConversation(organizationId, user.id, {
            id: conversationId,
            messages: nextStored,
            updatedAt: new Date().toISOString(),
          });

          logger.debug(
            {
              requestId,
              conversationId,
              status: result.status,
              durationMs: Date.now() - startedAt,
              responseChars: assistantText.length,
            },
            "Avo chat completed",
          );

          if (!request.signal.aborted) {
            send("result", { ...result, conversationId });
          }
        } catch (error) {
          if (isAbortError(error) || request.signal.aborted) {
            return;
          }

          logger.error(
            {
              err: error,
              requestId,
              conversationId,
              organizationId,
              userId: user.id,
              durationMs: Date.now() - startedAt,
            },
            "Avo chat failed",
          );

          send("error", {
            message: "Avo request failed",
            code: classifyAvoFailure(error),
            requestId,
          });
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
  } catch (error) {
    logger.error(
      { err: error, requestId, durationMs: Date.now() - startedAt },
      "Avo chat failed",
    );

    return NextResponse.json(
      {
        error: "Avo request failed",
        code: classifyAvoFailure(error),
        requestId,
      },
      { status: 500 },
    );
  }
}
