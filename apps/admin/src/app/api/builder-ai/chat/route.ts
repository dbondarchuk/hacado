import {
  getActor,
  getOrganizationIdAndSlug,
  getServicesContainer,
  getSession,
} from "@/app/utils";
import { classifyAvoFailure } from "@/lib/avo/request-error";
import { createAvoAgentToolDeps } from "@/lib/avo/specialist-agents";
import { editorAgentJobTools, runWithAvoAgentDeps } from "@hacado/ai-avo";
import {
  assertDocumentRevision,
  BuilderAIError,
  checkRateLimit,
  loadBusinessContext,
  resolveContentLanguage,
  runBuilderAIOrchestrator,
  type BuilderAIChatRequest,
  type BuilderKind,
  type ToolResultCache,
} from "@hacado/ai-builder-core";
import {
  buildEmailSystemPrompt,
  createEmailBuilderAIAdapter,
  EMAIL_QUALITY_NUDGE,
  emailHasBlockingQualityIssue,
  emailNeedsQualityFix,
  emailQualityDiagnostics,
  emailQualityIssue,
} from "@hacado/ai-builder-email/server";
import {
  buildPageSystemPrompt,
  createPageBuilderAIAdapter,
  searchLiveDesignPatterns,
} from "@hacado/ai-builder-page/server";
import {
  buildTextMessageSystemPrompt,
  createTextMessageBuilderAIAdapter,
  TEXT_MESSAGE_QUALITY_NUDGE,
  textMessageNeedsQualityFix,
} from "@hacado/ai-builder-text-message";
import { getAppBlockCatalog } from "@hacado/app-store/blocks/ai-catalog";
import { getLoggerFactory } from "@hacado/logger";
import { getRedisClient } from "@hacado/services/bullmq";
import type { AIStreamEvent } from "@hacado/types/ai";
import { getTranslations } from "next-intl/server";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const RATE_LIMIT = Number(process.env.AI_RATE_LIMIT ?? 30);
const RATE_WINDOW_MS = Number(process.env.AI_RATE_WINDOW_MS ?? 60_000);

function createRedisToolCache(): ToolResultCache {
  return {
    async get(key) {
      const redis = getRedisClient();
      await redis.connect().catch(() => undefined);

      return redis.get(key);
    },
    async set(key, value, ttlSeconds) {
      const redis = getRedisClient();
      await redis.connect().catch(() => undefined);
      await redis.set(key, value, "EX", ttlSeconds);
    },
  };
}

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

/**
 * @openapi
 * tags:
 *   - Builder AI
 * summary: Chat with builder AI
 * description: Requires builder, document, and message. documentRevision is checked against the supplied document. The response streams progress, text-delta, media, result, and error events using server-sent events.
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
 *           module: "@hacado/ai-builder-core"
 *           export: BuilderAIChatRequest
 *         x-typescript-component: BuilderAIChatInput
 * responses:
 *   "200":
 *     description: Builder AI event stream.
 *     content:
 *       text/event-stream:
 *         schema:
 *           type: string
 *   "400":
 *     description: Invalid request or non-retryable AI error.
 *   "409":
 *     description: Document revision is stale.
 *   "429":
 *     description: Rate limit exceeded.
 *   "500":
 *     description: Request failed.
 *   "503":
 *     description: Retryable AI error.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/builder-ai/chat")("POST");
  const candidateId = request.headers.get("x-avo-request-id") ?? "";
  const requestId = /^[a-zA-Z0-9-]{1,100}$/.test(candidateId)
    ? candidateId
    : crypto.randomUUID();

  const startedAt = Date.now();

  logger.debug({ requestId }, "Builder Avo request received");

  try {
    const { organizationId } = await getOrganizationIdAndSlug();
    const rate = checkRateLimit({
      key: `builder-ai:${organizationId}`,
      limit: RATE_LIMIT,
      windowMs: RATE_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded", resetAt: rate.resetAt },
        { status: 429 },
      );
    }

    const body = (await request.json()) as BuilderAIChatRequest;

    if (!body?.builder || !body?.document || !body?.message) {
      return NextResponse.json(
        { error: "builder, document, and message are required" },
        { status: 400 },
      );
    }

    const builder = body.builder as BuilderKind;

    logger.debug(
      {
        organizationId,
        requestId,
        builder,
        documentId: body.documentId,
        conversationId: body.conversationId,
        actionId: body.actionId,
        messageChars: body.message.length,
        historyTurns: body.messages?.length ?? 0,
      },
      "builder-ai chat request",
    );

    const revisionCheck = assertDocumentRevision(
      body.document,
      body.documentRevision,
    );

    if (!revisionCheck.ok) {
      return NextResponse.json(
        {
          error: "stale_revision",
          actualRevision: revisionCheck.actual,
        },
        { status: 409 },
      );
    }

    const services = await getServicesContainer();
    const session = await getSession();
    const actor = await getActor();
    const agentDeps = createAvoAgentToolDeps({
      requestId,
      services,
      user: session.user,
      actor,
      organizationId,
    });

    const isTextMessage = builder === "text-message";
    const isEmail = builder === "email";
    const connectedApps =
      body.apps ??
      (isEmail || isTextMessage
        ? []
        : (
            await services.connectedAppsService.getAppsByScope("ui-components")
          ).map((app) => ({
            appId: String(app._id),
            appName: app.name,
          })));

    const adapter = isTextMessage
      ? createTextMessageBuilderAIAdapter()
      : isEmail
        ? createEmailBuilderAIAdapter()
        : createPageBuilderAIAdapter({
            builder,
            additionalBlocks: getAppBlockCatalog(connectedApps, builder),
          });

    // Language only — business/catalog/apps/chrome are loaded via platform tools.
    const businessRaw = await loadBusinessContext(services);
    const brandLanguage =
      typeof businessRaw.brand?.language === "string"
        ? businessRaw.brand.language
        : null;

    const language = resolveContentLanguage({
      documentLanguage: body.documentSettings?.language,
      brandLanguage,
    });

    const t = await getTranslations("builder.ai");
    const systemPrompt = isTextMessage
      ? buildTextMessageSystemPrompt(language)
      : isEmail
        ? buildEmailSystemPrompt(language)
        : buildPageSystemPrompt(
            builder === "footer" ? "footer" : "page",
            language,
          );

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          controller.enqueue(encodeSse(event, data));
        };

        const onEvent = (event: AIStreamEvent) => {
          if (request.signal.aborted) return;

          if (event.type === "step") {
            logger.debug(
              { requestId, stepId: event.id, phase: event.phase },
              "Builder Avo progress",
            );

            send("step", event);
          } else if (event.type === "text-delta") {
            send("text-delta", { text: event.text });
          }
        };

        try {
          const response = await runWithAvoAgentDeps(agentDeps, () =>
            runBuilderAIOrchestrator(
              {
                builder,
                documentId: body.documentId,
                document: body.document,
                documentRevision: body.documentRevision,
                selection: body.selection,
                message: body.message,
                conversationId: body.conversationId,
                messages: body.messages,
                actionId: body.actionId,
                args: body.args,
                documentSettings: body.documentSettings,
              },
              {
                adapter,
                organizationId,
                language,
                systemPrompt,
                abortSignal: request.signal,
                onEvent,
                localizedStrings: {
                  offTopicRefusal: t("responses.offTopic"),
                  missingProposal: t("responses.missingProposal"),
                },
                services,
                cache: createRedisToolCache(),
                extraJobTools: editorAgentJobTools({
                  signal: request.signal,
                  language,
                  onEvent: (event, data) => {
                    if (event === "avo.media") send("media", data);
                    if (
                      event === "avo.progress" &&
                      data &&
                      typeof data === "object"
                    ) {
                      const progress = data as {
                        labelKey?: string;
                        label?: string;
                      };

                      send("step", {
                        type: "step",
                        id: crypto.randomUUID(),
                        label: progress.label || "",
                        labelKey: progress.labelKey,
                        phase: "start",
                      });
                    }
                  },
                }),
                searchDesignPatterns:
                  isEmail || isTextMessage
                    ? undefined
                    : ({ query, limit }) =>
                        searchLiveDesignPatterns({
                          document: body.document,
                          query,
                          limit,
                        }),
                qualityGate: isTextMessage
                  ? {
                      needsFix: (input) =>
                        textMessageNeedsQualityFix({
                          ...input,
                          args: body.args,
                          language,
                        }),
                      nudge: TEXT_MESSAGE_QUALITY_NUDGE,
                    }
                  : isEmail
                    ? {
                        needsFix: emailNeedsQualityFix,
                        blocksProposal: emailHasBlockingQualityIssue,
                        getIssue: emailQualityIssue,
                        getDiagnostics: emailQualityDiagnostics,
                        nudge: EMAIL_QUALITY_NUDGE,
                      }
                    : undefined,
                maxToolIterations: 12,
                maxCorrections: 2,
              },
            ),
          );

          if (
            !response.text?.trim() &&
            !response.askUser &&
            !response.proposal &&
            !response.settingsProposal
          ) {
            throw new Error("Builder Avo returned an empty response");
          }

          if (!request.signal.aborted) {
            logger[response.status === "failed" ? "warn" : "debug"](
              {
                requestId,
                conversationId: body.conversationId,
                status: response.status,
                validationIssues: response.validationIssues,
                durationMs: Date.now() - startedAt,
              },
              "Builder Avo request completed",
            );

            send("result", response);
          }
        } catch (error) {
          if (isAbortError(error) || request.signal.aborted) {
            return;
          }

          logger.error(
            {
              err: error,
              requestId,
              builder,
              organizationId,
              documentId: body.documentId,
              conversationId: body.conversationId,
              actionId: body.actionId,
              code: error instanceof BuilderAIError ? error.code : undefined,
              retryable:
                error instanceof BuilderAIError ? error.retryable : undefined,
              aborted: request.signal.aborted,
            },
            "builder-ai chat failed",
          );

          if (error instanceof BuilderAIError) {
            send("error", {
              message: error.message,
              code: classifyAvoFailure(error),
              requestId,
            });
          } else {
            send("error", {
              message: "Avo request failed",
              code: classifyAvoFailure(error),
              requestId,
            });
          }
        } finally {
          controller.close();
        }
      },
      cancel() {
        // Client disconnect / Stop — AbortSignal on the request handles provider abort.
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
    logger.error({ err: error, requestId }, "builder-ai chat failed");

    if (error instanceof BuilderAIError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.retryable ? 503 : 400 },
      );
    }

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
