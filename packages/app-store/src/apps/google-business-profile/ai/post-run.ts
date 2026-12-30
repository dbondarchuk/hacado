import {
  absorbEditorToolProposals,
  completedAgentSummary,
  editorAgentJobTools,
  editorHandoffIfNoDraft,
  editorHandoffSummary,
  withEditorHandoff,
  type AvoProposal,
} from "@hacado/ai-avo";
import type { AIProvider } from "@hacado/ai-core";
import {
  getAIProvider,
  resolveModelForTask,
  type AIMessage,
  type AIToolCall,
} from "@hacado/ai-core";
import type { AIToolsSession } from "@hacado/ai-tools";
import {
  collectToolRoutingPreferences,
  createAIToolsSession,
  resolveToolUi,
} from "@hacado/ai-tools";
import { getLoggerFactory, type AppLogger } from "@hacado/logger";
import type { AskUserRequest } from "@hacado/types/ai";
import type { ConnectedAppData } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import {
  GBP_POST_AI_SSE_ASK_USER,
  GBP_POST_AI_SSE_DELTA,
  GBP_POST_AI_SSE_PROGRESS,
} from "./events";
import {
  buildGbpPostAiSystemPrompt,
  buildGbpPostAiUserPrompt,
} from "./post-prompts";
import {
  mergeGbpPostAiProposal,
  parseGbpPostAiProposalText,
  type GbpPostAiDraftContext,
  type GbpPostAiProposal,
  type GbpPostAiRunResult,
} from "./post-schema";

const MAX_TOOL_ITERATIONS = 8;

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
  emit: (event: string, data: unknown) => void,
  text: string | undefined,
) {
  const narration = extractNarrationText(text);
  if (!narration) return;

  emit(GBP_POST_AI_SSE_DELTA, {
    text: narration.endsWith("\n") ? narration : `${narration}\n\n`,
  });
}

type ToolLoopResult =
  | {
      kind: "ask";
      askUser: AskUserRequest;
      text?: string;
      proposals: AvoProposal[];
    }
  | {
      kind: "text";
      text: string;
      proposals: AvoProposal[];
      agentSummary?: string;
    };

export async function runGbpAiToolLoop(input: {
  messages: AIMessage[];
  session: AIToolsSession;
  provider: AIProvider;
  model: string;
  organizationId: string;
  actionId: string;
  signal: AbortSignal;
  emit: (event: string, data: unknown) => void;
  logger: AppLogger;
}): Promise<ToolLoopResult> {
  let assistantText = "";
  let proposals: AvoProposal[] = [];
  let agentSummary: string | undefined;

  for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration += 1) {
    if (input.signal.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const result = await input.provider.generate({
      task: "copywriting",
      model: input.model,
      temperature: 0.4,
      maxOutputTokens: 2048,
      promptCacheKey: `google-business-profile-ai:${input.organizationId}`,
      messages: input.messages,
      tools: input.session.definitions,
      abortSignal: input.signal,
    });

    assistantText = result.text || assistantText;
    emitNarration(input.emit, result.text);

    if (!result.toolCalls.length) break;

    input.messages.push({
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

      const toolUi = resolveToolUi(toolCall.name, input.session.definitions);
      input.emit(GBP_POST_AI_SSE_PROGRESS, {
        phase: "tool",
        tool: toolCall.name,
        label: toolUi.label,
        labelKey: toolUi.labelKey,
        stepPhase: "start",
      });

      let toolResult: unknown;
      try {
        toolResult = await input.session.execute(
          toolCall.name,
          toolCall.arguments ?? {},
        );
      } catch (error: any) {
        input.logger.warn(
          { err: error, tool: toolCall.name, actionId: input.actionId },
          "Google Business Profile post AI tool execution failed",
        );

        toolResult = { error: error?.message || String(error) };
      }

      proposals = absorbEditorToolProposals(proposals, toolResult);
      input.emit(GBP_POST_AI_SSE_PROGRESS, {
        phase: "tool",
        tool: toolCall.name,
        label: toolUi.label,
        labelKey: toolUi.labelKey,
        stepPhase: "done",
      });

      agentSummary =
        completedAgentSummary(toolCall.name, toolResult) ?? agentSummary;

      if (isAskUserResult(toolResult)) {
        input.emit(GBP_POST_AI_SSE_ASK_USER, toolResult.askUser);
        return {
          kind: "ask",
          askUser: toolResult.askUser,
          text: assistantText.trim() || toolResult.askUser.question,
          proposals,
        };
      }

      input.messages.push({
        role: "tool",
        content: JSON.stringify(toolResult),
        toolCallId: toolCall.id,
        name: toolCall.name,
      });

      if (toolCall.name === "platform_askUser") pausedForAskUser = true;
    }
  }

  return { kind: "text", text: assistantText, proposals, agentSummary };
}

export async function runGbpPostAiGenerate(input: {
  appData: ConnectedAppData;
  services: IServicesContainer;
  actionId: string;
  instruction: string;
  draft: GbpPostAiDraftContext;
  language?: string;
  voice?: string;
  signal: AbortSignal;
  emit: (event: string, data: unknown) => void;
}): Promise<GbpPostAiRunResult> {
  const logger = getLoggerFactory("google-business-profile-ai")(
    "runGbpPostAiGenerate",
  );

  const started = Date.now();
  input.emit(GBP_POST_AI_SSE_PROGRESS, {
    phase: "preparing",
    label: "Preparing",
  });

  const session = await createAIToolsSession({
    consumer: "google-business-profile-ai",
    services: input.services,
    signal: input.signal,
    jobTools: editorAgentJobTools({
      signal: input.signal,
      language: input.language,
      onEvent: (_event, data) => {
        if (data && typeof data === "object" && "label" in data) {
          input.emit(GBP_POST_AI_SSE_PROGRESS, data);
        }
      },
    }),
  });

  const handoff = withEditorHandoff({
    system: buildGbpPostAiSystemPrompt(input.language, input.voice),
    user: buildGbpPostAiUserPrompt({
      actionId: input.actionId,
      instruction: input.instruction,
      draft: input.draft,
    }),
    preferences: collectToolRoutingPreferences(session.definitions),
  });

  const messages: AIMessage[] = [
    { role: "system", content: handoff.system },
    { role: "user", content: handoff.user },
  ];

  const resolved = resolveModelForTask("copywriting");
  const provider = getAIProvider(resolved.provider);

  input.emit(GBP_POST_AI_SSE_PROGRESS, {
    phase: "generating",
    label: "Generating",
  });

  try {
    let proposal: GbpPostAiProposal | undefined;
    let relatedProposals: AvoProposal[] | undefined;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const turn = await runGbpAiToolLoop({
        messages,
        session,
        provider,
        model: resolved.model,
        organizationId: input.appData.organizationId,
        actionId: input.actionId,
        signal: input.signal,
        emit: input.emit,
        logger,
      });

      if (turn.kind === "ask") {
        return {
          status: "waiting_for_user",
          askUser: turn.askUser,
          text: turn.text,
          relatedProposals: turn.proposals.length ? turn.proposals : undefined,
        };
      }

      const handoffTurn = editorHandoffIfNoDraft({
        text: turn.text,
        proposals: turn.proposals,
        agentSummary: turn.agentSummary,
      });

      if (handoffTurn) {
        return {
          status: "completed",
          proposal: { summaryText: handoffTurn.summary },
          relatedProposals: handoffTurn.relatedProposals,
        };
      }

      input.emit(GBP_POST_AI_SSE_PROGRESS, {
        phase: "parsing",
        label: "Parsing",
      });

      let parsed: GbpPostAiProposal;
      try {
        parsed = parseGbpPostAiProposalText(turn.text || "{}");
      } catch (error) {
        if (turn.proposals.length) {
          return {
            status: "completed",
            proposal: { summaryText: editorHandoffSummary(turn.text) },
            relatedProposals: turn.proposals,
          };
        }

        if (attempt === 1) throw error;

        messages.push(
          { role: "assistant", content: turn.text || "" },
          {
            role: "user",
            content:
              "That was not valid post JSON. Return one JSON object only, with no markdown fences.",
          },
        );

        continue;
      }

      const merged = mergeGbpPostAiProposal(input.draft, parsed);
      if (!merged.summary?.trim()) {
        if (turn.proposals.length) {
          return {
            status: "completed",
            proposal: { summaryText: editorHandoffSummary(turn.text) },
            relatedProposals: turn.proposals,
          };
        }

        if (attempt === 1) {
          throw new Error("google_business_profile_ai_summary_required");
        }

        messages.push(
          { role: "assistant", content: turn.text || "" },
          {
            role: "user",
            content:
              "The post still needs a summary. Return JSON only with a summary of 1-1500 characters.",
          },
        );

        continue;
      }

      proposal = parsed;
      relatedProposals = turn.proposals.length ? turn.proposals : undefined;
      break;
    }

    if (!proposal) throw new Error("google_business_profile_ai_invalid_json");

    const summary = proposal.summaryText?.trim();
    if (summary) emitNarration(input.emit, summary);

    logger.debug(
      {
        actionId: input.actionId,
        durationMs: Date.now() - started,
        hasSummary: Boolean(summary),
      },
      "Google Business Profile post AI generate completed",
    );

    return { status: "completed", proposal, relatedProposals };
  } catch (error) {
    logger.error(
      {
        err: error,
        actionId: input.actionId,
        organizationId: input.appData.organizationId,
        durationMs: Date.now() - started,
        aborted: input.signal.aborted,
      },
      "Google Business Profile post AI generate failed",
    );

    throw error;
  }
}
