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
  FORMS_AI_SSE_ASK_USER,
  FORMS_AI_SSE_DELTA,
  FORMS_AI_SSE_PROGRESS,
} from "./events";
import { buildFormAiSystemPrompt, buildFormAiUserPrompt } from "./prompts";
import {
  parseFormAiProposalText,
  validateMergedForm,
  type FormAiDraftContext,
  type FormAiProposal,
  type FormAiRunResult,
} from "./schema";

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

/** Prefer prose before a JSON object so mixed model turns still talk to the user. */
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

/** Emit short user-facing narration; never stream raw proposal JSON. */
function emitNarration(
  emit: (event: string, data: unknown) => void,
  text: string | undefined,
) {
  const narration = extractNarrationText(text);
  if (!narration) return;

  emit(FORMS_AI_SSE_DELTA, {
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

async function runToolLoop(input: {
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
      maxOutputTokens: 4096,
      promptCacheKey: `forms-ai:${input.organizationId}`,
      messages: input.messages,
      tools: input.session.definitions,
      abortSignal: input.signal,
    });

    assistantText = result.text || assistantText;
    emitNarration(input.emit, result.text);

    if (!result.toolCalls.length) {
      break;
    }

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

      input.emit(FORMS_AI_SSE_PROGRESS, {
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
          {
            err: error,
            tool: toolCall.name,
            actionId: input.actionId,
          },
          "Forms AI tool execution failed",
        );

        toolResult = {
          error: error?.message || String(error),
        };
      }

      proposals = absorbEditorToolProposals(proposals, toolResult);

      input.emit(FORMS_AI_SSE_PROGRESS, {
        phase: "tool",
        tool: toolCall.name,
        label: toolUi.label,
        labelKey: toolUi.labelKey,
        stepPhase: "done",
      });

      if (toolCall.name === "platform_askUser" && isAskUserResult(toolResult)) {
        input.emit(FORMS_AI_SSE_ASK_USER, toolResult.askUser);
        return {
          kind: "ask",
          askUser: toolResult.askUser,
          text: assistantText.trim() || toolResult.askUser.question,
          proposals,
        };
      }

      agentSummary =
        completedAgentSummary(toolCall.name, toolResult) ?? agentSummary;

      input.messages.push({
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

  return { kind: "text", text: assistantText, proposals, agentSummary };
}

export async function runFormAiGenerate(input: {
  appData: ConnectedAppData;
  services: IServicesContainer;
  actionId: string;
  instruction: string;
  draft: FormAiDraftContext;
  formId?: string;
  language?: string;
  signal: AbortSignal;
  emit: (event: string, data: unknown) => void;
}): Promise<FormAiRunResult> {
  const logger = getLoggerFactory("forms-ai")("runFormAiGenerate");
  const started = Date.now();

  logger.debug(
    {
      actionId: input.actionId,
      organizationId: input.appData.organizationId,
      appId: input.appData._id,
      formId: input.formId,
      instructionChars: input.instruction.length,
    },
    "Starting forms AI generate",
  );

  input.emit(FORMS_AI_SSE_PROGRESS, {
    phase: "preparing",
    label: "Preparing",
  });

  const session = await createAIToolsSession({
    consumer: "forms-ai",
    services: input.services,
    signal: input.signal,
    jobTools: editorAgentJobTools({
      signal: input.signal,
      language: input.language,
      onEvent: (_event, data) => {
        if (data && typeof data === "object" && "label" in data) {
          input.emit(FORMS_AI_SSE_PROGRESS, data);
        }
      },
    }),
  });

  const handoff = withEditorHandoff({
    system: buildFormAiSystemPrompt(input.language),
    user: buildFormAiUserPrompt({
      actionId: input.actionId,
      instruction: input.instruction,
      draft: input.draft,
    }),
    preferences: collectToolRoutingPreferences(session.definitions),
    recordId: input.formId,
    recordName: input.draft.name,
  });

  const messages: AIMessage[] = [
    { role: "system", content: handoff.system },
    { role: "user", content: handoff.user },
  ];

  const resolved = resolveModelForTask("copywriting");
  const provider = getAIProvider(resolved.provider);

  logger.debug(
    {
      model: resolved.model,
      provider: resolved.provider,
      toolCount: session.definitions.length,
    },
    "Forms AI model and tools ready",
  );

  input.emit(FORMS_AI_SSE_PROGRESS, {
    phase: "generating",
    label: "Generating",
  });

  try {
    let proposal: FormAiProposal | undefined;
    let relatedProposals: AvoProposal[] | undefined;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const turn = await runToolLoop({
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
        logger.debug(
          {
            actionId: input.actionId,
            durationMs: Date.now() - started,
          },
          "Forms AI paused for askUser",
        );

        return {
          status: "waiting_for_user",
          askUser: turn.askUser,
          text: turn.text,
          relatedProposals: turn.proposals.length ? turn.proposals : undefined,
        };
      }

      const handoff = editorHandoffIfNoDraft({
        text: turn.text,
        proposals: turn.proposals,
        agentSummary: turn.agentSummary,
      });

      if (handoff) {
        return {
          status: "completed",
          proposal: { summary: handoff.summary },
          relatedProposals: handoff.relatedProposals,
        };
      }

      input.emit(FORMS_AI_SSE_PROGRESS, {
        phase: "parsing",
        label: "Parsing",
      });

      let parsed: FormAiProposal;
      try {
        parsed = parseFormAiProposalText(turn.text || "{}");
      } catch (error) {
        if (turn.proposals.length) {
          return {
            status: "completed",
            proposal: { summary: editorHandoffSummary(turn.text) },
            relatedProposals: turn.proposals,
          };
        }

        if (attempt === 1) throw error;

        messages.push(
          { role: "assistant", content: turn.text || "" },
          {
            role: "user",
            content:
              "That was not valid form JSON. Return one JSON object only, with no markdown fences, matching the schema in the system prompt.",
          },
        );

        continue;
      }

      const validated = validateMergedForm(input.draft, parsed);
      if (!validated.ok) {
        if (turn.proposals.length) {
          return {
            status: "completed",
            proposal: { summary: editorHandoffSummary(turn.text) },
            relatedProposals: turn.proposals,
          };
        }

        if (attempt === 1) {
          throw new Error(validated.issues);
        }

        messages.push(
          { role: "assistant", content: turn.text || "" },
          {
            role: "user",
            content: [
              "The merged form is invalid. Fix it and return JSON only.",
              validated.issues,
            ].join("\n"),
          },
        );

        continue;
      }

      proposal = parsed;
      relatedProposals = turn.proposals.length ? turn.proposals : undefined;
      break;
    }

    if (!proposal) {
      throw new Error("forms_ai_invalid_json");
    }

    const summary = proposal.summary?.trim();
    if (summary) {
      emitNarration(input.emit, summary);
    }

    logger.debug(
      {
        actionId: input.actionId,
        durationMs: Date.now() - started,
        hasSummary: Boolean(summary),
        hasFields: Boolean(proposal.fields?.length),
      },
      "Forms AI generate completed",
    );

    return {
      status: "completed",
      proposal,
      relatedProposals,
    };
  } catch (error) {
    logger.error(
      {
        err: error,
        actionId: input.actionId,
        organizationId: input.appData.organizationId,
        model: resolved.model,
        provider: resolved.provider,
        durationMs: Date.now() - started,
        aborted: input.signal.aborted,
      },
      "Forms AI generate failed",
    );

    throw error;
  }
}
