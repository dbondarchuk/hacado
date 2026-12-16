import {
  getAIProvider,
  resolveModelForTask,
  type AIMessage,
  type AIProvider,
  type AIToolCall,
  type AIToolDefinition,
  type GenerateResult,
  type TokenUsage,
} from "@hacado/ai-core";
import {
  collectToolRoutingPreferences,
  createAIToolsSession,
  resolveToolUi,
} from "@hacado/ai-tools";
import { getLoggerFactory } from "@hacado/logger";
import type { AskUserRequest } from "@hacado/types/ai";
import { forwardSpecialistAgentEvent } from "./agents";
import { AVO_CONTEXT_MESSAGE_LIMIT } from "./context-window";
import {
  AVO_SSE_ASK_USER,
  AVO_SSE_DELTA,
  AVO_SSE_PROGRESS,
  AVO_SSE_PROPOSAL,
} from "./events";
import { createAvoJobTools } from "./job-tools";
import { buildAvoContextMessage, buildAvoSystemPrompt } from "./prompts";
import {
  extractProposalsFromToolResult,
  mergeProposalsUnique,
} from "./proposals";
import {
  classifyAvoScope,
  heuristicScopeGate,
  OFF_TOPIC_REFUSAL,
} from "./scope-gate";
import type {
  AvoChatResult,
  AvoProposal,
  RunAvoOrchestratorInput,
} from "./types";

const MAX_TOOL_ITERATIONS = 8;

function mergeUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    inputTokens: (a.inputTokens ?? 0) + (b.inputTokens ?? 0),
    outputTokens: (a.outputTokens ?? 0) + (b.outputTokens ?? 0),
    cachedInputTokens: (a.cachedInputTokens ?? 0) + (b.cachedInputTokens ?? 0),
    reasoningTokens: (a.reasoningTokens ?? 0) + (b.reasoningTokens ?? 0),
    totalTokens: (a.totalTokens ?? 0) + (b.totalTokens ?? 0),
  };
}

function isAskUserResult(
  result: unknown,
): result is { askUser: AskUserRequest } {
  return Boolean(
    result &&
      typeof result === "object" &&
      "askUser" in result &&
      (result as { askUser?: unknown }).askUser,
  );
}

function looksLikeJsonPayload(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("```");
}

function extractNarrationText(text: string | undefined): string | undefined {
  const trimmed = text?.trim();
  if (!trimmed) return undefined;
  if (!looksLikeJsonPayload(trimmed)) return trimmed;

  const fenceIdx = trimmed.search(/```(?:json)?/i);
  const braceIdx = trimmed.indexOf("{");
  const jsonStart =
    fenceIdx >= 0 && (braceIdx < 0 || fenceIdx < braceIdx)
      ? fenceIdx
      : braceIdx;

  if (jsonStart <= 0) return undefined;

  const leading = trimmed.slice(0, jsonStart).trim();
  return leading || undefined;
}

function emitNarration(
  onEvent: RunAvoOrchestratorInput["onEvent"],
  text: string | undefined,
) {
  if (!onEvent) return;

  const narration = extractNarrationText(text);
  if (!narration) return;

  onEvent(AVO_SSE_DELTA, {
    text: narration.endsWith("\n") ? narration : `${narration}\n\n`,
  });
}

function emitProposals(
  onEvent: RunAvoOrchestratorInput["onEvent"],
  proposals: AvoProposal[],
) {
  if (!onEvent) return;

  for (const proposal of proposals) {
    onEvent(AVO_SSE_PROPOSAL, { proposal });
  }
}

function appendAssistantText(existing: string, next: string): string {
  const trimmed = next.trim();
  if (!trimmed) return existing;

  if (!existing.trim()) return trimmed;

  return `${existing.trimEnd()}\n\n${trimmed}`;
}

async function runAvoModelTurn(input: {
  provider: AIProvider;
  model: string;
  messages: AIMessage[];
  tools: AIToolDefinition[];
  promptCacheKey: string;
  signal?: AbortSignal;
  onEvent?: RunAvoOrchestratorInput["onEvent"];
}): Promise<GenerateResult> {
  const generateInput = {
    task: "document_editing" as const,
    model: input.model,
    temperature: 0.35,
    maxOutputTokens: 8192,
    promptCacheKey: input.promptCacheKey,
    messages: input.messages,
    tools: input.tools,
    abortSignal: input.signal,
  };

  if (typeof input.provider.stream === "function") {
    let text = "";
    const toolCalls: AIToolCall[] = [];
    let finish: GenerateResult | undefined;

    for await (const chunk of input.provider.stream(generateInput)) {
      if (input.signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      if (chunk.type === "text-delta") {
        if (chunk.textDelta) {
          text += chunk.textDelta;
          input.onEvent?.(AVO_SSE_DELTA, { text: chunk.textDelta });
        }
      } else if (chunk.type === "tool-call") {
        toolCalls.push(chunk.toolCall);
      } else if (chunk.type === "finish") {
        finish = chunk.result;
      } else if (chunk.type === "error") {
        throw new Error(chunk.error.message || "Avo model stream failed");
      }
    }

    if (finish) {
      return {
        ...finish,
        text: finish.text || text,
        toolCalls: finish.toolCalls.length ? finish.toolCalls : toolCalls,
      };
    }

    return {
      text,
      toolCalls,
      usage: {},
      finishReason: "stop",
      model: input.model,
      provider: input.provider.id,
      durationMs: 0,
    };
  }

  const result = await input.provider.generate(generateInput);
  emitNarration(input.onEvent, result.text);
  return result;
}

export async function runAvoOrchestrator(
  input: RunAvoOrchestratorInput,
): Promise<AvoChatResult> {
  const logger = getLoggerFactory("avo-ai")("runAvoOrchestrator");
  const started = Date.now();
  const { request, services, user, signal, onEvent } = input;
  const language =
    request.language ?? request.context.language ?? user.language ?? "en";

  let usage: TokenUsage = {};

  logger.debug(
    {
      organizationId: request.organizationId,
      userId: user.id,
      requestId: input.requestId,
      surface: request.context.surface,
      route: request.context.route,
      messageChars: request.message.length,
    },
    "Starting Avo orchestrator",
  );

  onEvent?.(AVO_SSE_PROGRESS, {
    phase: "scope",
    label: "Checking request",
    stepPhase: "start",
  });

  const connectedApps = await services.connectedAppsService.getApps();
  const installed = {
    appNames: [
      ...new Set(connectedApps.map((app) => app.name).filter(Boolean)),
    ],
  };

  const scopeHistory = (request.history ?? [])
    .filter(
      (entry) =>
        (entry.role === "user" || entry.role === "assistant") &&
        typeof entry.content === "string",
    )
    .map((entry) => ({
      role: entry.role,
      content: entry.content,
    }));

  const quickGate = heuristicScopeGate({
    message: request.message,
    actionId: request.actionId ?? request.context.actionId,
    installed,
    history: scopeHistory,
  });

  const scope =
    quickGate ??
    (await classifyAvoScope({
      message: request.message,
      actionId: request.actionId ?? request.context.actionId,
      providerId: input.providerId,
      installed,
      history: scopeHistory,
    }));

  if (scope.usage) usage = mergeUsage(usage, scope.usage);

  onEvent?.(AVO_SSE_PROGRESS, {
    phase: "scope",
    label: "Checking request",
    stepPhase: "done",
  });

  if (!scope.allowed) {
    logger.debug(
      { source: scope.source, durationMs: Date.now() - started },
      "Avo scope gate refused message",
    );

    onEvent?.(AVO_SSE_DELTA, { text: OFF_TOPIC_REFUSAL });

    return { status: "off_topic", text: OFF_TOPIC_REFUSAL, usage };
  }

  onEvent?.(AVO_SSE_PROGRESS, {
    phase: "preparing",
    label: "Preparing",
    stepPhase: "start",
  });

  const jobTools = createAvoJobTools(
    services,
    user,
    request.context,
    input.agentDeps
      ? {
          listAgents: input.agentDeps.listAgents,
          runAgent: async (agentInput) =>
            input.agentDeps!.runAgent({
              ...agentInput,
              signal: agentInput.signal ?? signal,
              language: agentInput.language ?? language,
              onEvent: (event, data) => {
                if (agentInput.onEvent) {
                  agentInput.onEvent(event, data);
                }

                forwardSpecialistAgentEvent(onEvent, event, data);
              },
            }),
        }
      : undefined,
    signal,
    input.requestId,
  );

  const session = await createAIToolsSession({
    consumer: "avo",
    services,
    user,
    signal,
    jobTools: [
      ...jobTools.filter(
        (tool) =>
          !(
            request.context.surface === "avo-insights" ||
            request.context.entityType === "avo-insight"
          ) || tool.definition.name !== "avo_proposeSendCommunication",
      ),
      ...(input.insightTools ?? []),
    ],
  });

  const routingPreferences = collectToolRoutingPreferences(session.definitions);

  // Keep recent turns only. No LLM summarization yet; long chats are windowed.
  const historySource = (request.history ?? []).slice(
    -AVO_CONTEXT_MESSAGE_LIMIT,
  );

  const historyMessages: AIMessage[] = historySource.map((message) => ({
    role: message.role,
    content: message.content,
  }));

  const messages: AIMessage[] = [
    { role: "system", content: buildAvoSystemPrompt(language) },
    ...historyMessages,
    {
      role: "user",
      content: [
        buildAvoContextMessage(request.context, language, routingPreferences),
        "",
        `User message:\n${request.message.trim()}`,
      ].join("\n"),
    },
  ];

  const resolved = resolveModelForTask("document_editing");
  const provider = getAIProvider(input.providerId ?? resolved.provider);

  logger.debug(
    {
      model: resolved.model,
      provider: resolved.provider,
      toolCount: session.definitions.length,
      jobToolCount: jobTools.length,
    },
    "Avo model and tools ready",
  );

  onEvent?.(AVO_SSE_PROGRESS, {
    phase: "preparing",
    label: "Preparing",
    stepPhase: "done",
  });

  onEvent?.(AVO_SSE_PROGRESS, {
    phase: "thinking",
    label: "Thinking",
    stepPhase: "start",
  });

  let assistantText = "";
  let finalResponseText = "";
  let executedTools = false;
  let proposals: AvoProposal[] = [];

  try {
    for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration += 1) {
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      logger.debug(
        {
          requestId: input.requestId,
          iteration,
          messageCount: messages.length,
          proposalCount: proposals.length,
        },
        "Avo model iteration started",
      );

      const result = await runAvoModelTurn({
        provider,
        model: resolved.model,
        messages,
        tools: session.definitions,
        promptCacheKey: `avo:${request.organizationId}`,
        signal,
        onEvent,
      });

      usage = mergeUsage(usage, result.usage);
      logger.debug(
        {
          requestId: input.requestId,
          iteration,
          textChars: result.text?.length ?? 0,
          toolCalls: result.toolCalls.map((call) => call.name),
          finishReason: result.finishReason,
        },
        "Avo model iteration completed",
      );

      assistantText = appendAssistantText(assistantText, result.text || "");

      if (!result.toolCalls.length) {
        finalResponseText = result.text?.trim() ?? "";
        break;
      }

      messages.push({
        role: "assistant",
        content: result.text || "",
        toolCalls: result.toolCalls,
      });

      const askUserCall = result.toolCalls.find(
        (toolCall) => toolCall.name === "platform_askUser",
      );

      const ordered: AIToolCall[] = askUserCall
        ? [
            askUserCall,
            ...result.toolCalls.filter((toolCall) => toolCall !== askUserCall),
          ]
        : result.toolCalls;

      let pausedForAskUser = false;

      for (const toolCall of ordered) {
        if (pausedForAskUser) break;

        const toolUi = resolveToolUi(toolCall.name, session.definitions);

        onEvent?.(AVO_SSE_PROGRESS, {
          phase: "tool",
          tool: toolCall.name,
          label: toolUi.label,
          labelKey: toolUi.labelKey,
          stepPhase: "start",
        });

        const toolStartedAt = Date.now();
        executedTools = true;
        logger.debug(
          {
            requestId: input.requestId,
            iteration,
            tool: toolCall.name,
            toolCallId: toolCall.id,
          },
          "Avo tool started",
        );

        let toolResult: unknown;
        try {
          toolResult = await session.execute(
            toolCall.name,
            toolCall.arguments ?? {},
          );
        } catch (error: unknown) {
          const message =
            error instanceof Error ? error.message : String(error);

          logger.warn(
            {
              err: error,
              requestId: input.requestId,
              tool: toolCall.name,
              userId: user.id,
            },
            "Avo tool execution failed",
          );

          toolResult = { error: message };
        }

        logger.debug(
          {
            requestId: input.requestId,
            iteration,
            tool: toolCall.name,
            toolCallId: toolCall.id,
            durationMs: Date.now() - toolStartedAt,
            resultType: typeof toolResult,
          },
          "Avo tool finished",
        );

        onEvent?.(AVO_SSE_PROGRESS, {
          phase: "tool",
          tool: toolCall.name,
          label: toolUi.label,
          labelKey: toolUi.labelKey,
          stepPhase: "done",
        });

        const toolProposals = extractProposalsFromToolResult(toolResult);
        if (toolProposals.length) {
          proposals = mergeProposalsUnique(proposals, toolProposals);
          emitProposals(onEvent, toolProposals);
        }

        if (isAskUserResult(toolResult)) {
          logger.debug(
            {
              durationMs: Date.now() - started,
              tool: toolCall.name,
            },
            "Avo paused for askUser",
          );

          onEvent?.(AVO_SSE_ASK_USER, toolResult.askUser);

          return {
            status: "waiting_for_user",
            askUser: toolResult.askUser,
            text: assistantText.trim() || toolResult.askUser.question,
            proposals: proposals.length ? proposals : undefined,
            usage,
          };
        }

        messages.push({
          role: "tool",
          content: JSON.stringify(toolResult),
          toolCallId: toolCall.id,
          name: toolCall.name,
        });

        if (toolCall.name === "platform_askUser") {
          pausedForAskUser = true;
        }
      }
    }

    if (executedTools && !finalResponseText) {
      logger.debug(
        { requestId: input.requestId },
        "Generating Avo completion summary from tool results",
      );

      messages.push({
        role: "user",
        content:
          "Finish this turn now. Summarize what actually happened using only the tool results above. State what succeeded, what failed or remains incomplete, and any returned review link. Do not describe future actions or claim success without evidence. No more tools are available.",
      });

      const summary = await runAvoModelTurn({
        provider,
        model: resolved.model,
        messages,
        tools: [],
        promptCacheKey: `avo:${request.organizationId}`,
        signal,
        onEvent,
      });

      usage = mergeUsage(usage, summary.usage);
      finalResponseText = summary.text?.trim() ?? "";
      if (!finalResponseText) {
        throw new Error("Avo did not return a completion summary");
      }
    }

    const text = executedTools ? finalResponseText : assistantText.trim();

    if (!text && !proposals.length) {
      logger.error({}, "Avo model returned an empty response");
      throw new Error("Avo model returned an empty response");
    }

    logger.debug(
      {
        durationMs: Date.now() - started,
        textChars: text.length,
        proposalCount: proposals.length,
      },
      "Avo orchestrator completed",
    );

    return {
      status: "completed",
      text,
      proposals: proposals.length ? proposals : undefined,
      usage,
    };
  } catch (error) {
    logger.error(
      {
        err: error,
        durationMs: Date.now() - started,
        organizationId: request.organizationId,
        aborted: signal?.aborted,
      },
      "Avo orchestrator failed",
    );

    throw error;
  }
}
