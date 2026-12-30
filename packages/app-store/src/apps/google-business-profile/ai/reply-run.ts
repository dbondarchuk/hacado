import {
  editorAgentJobTools,
  editorHandoffIfNoDraft,
  editorHandoffSummary,
  withEditorHandoff,
  type AvoProposal,
} from "@hacado/ai-avo";
import {
  getAIProvider,
  resolveModelForTask,
  type AIMessage,
} from "@hacado/ai-core";
import {
  collectToolRoutingPreferences,
  createAIToolsSession,
} from "@hacado/ai-tools";
import { getLoggerFactory } from "@hacado/logger";
import type { ConnectedAppData } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import { GBP_POST_AI_SSE_PROGRESS } from "./events";
import { runGbpAiToolLoop } from "./post-run";
import {
  buildGbpReplyAiSystemPrompt,
  buildGbpReplyAiUserPrompt,
} from "./reply-prompts";
import {
  parseGbpReplyAiProposalText,
  type GbpReplyAiDraftContext,
  type GbpReplyAiProposal,
  type GbpReplyAiRunResult,
} from "./reply-schema";

export async function runGbpReplyAiGenerate(input: {
  appData: ConnectedAppData;
  services: IServicesContainer;
  actionId: string;
  instruction: string;
  draft: GbpReplyAiDraftContext;
  language?: string;
  voice?: string;
  signal: AbortSignal;
  emit: (event: string, data: unknown) => void;
}): Promise<GbpReplyAiRunResult> {
  const logger = getLoggerFactory("google-business-profile-ai")(
    "runGbpReplyAiGenerate",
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
    system: buildGbpReplyAiSystemPrompt(input.language, input.voice),
    user: buildGbpReplyAiUserPrompt({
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
    let proposal: GbpReplyAiProposal | undefined;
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

      let parsed: GbpReplyAiProposal;
      try {
        parsed = parseGbpReplyAiProposalText(turn.text || "{}");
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
              "That was not valid reply JSON. Return one JSON object only, with no markdown fences.",
          },
        );

        continue;
      }

      if (!parsed.comment?.trim()) {
        if (turn.proposals.length) {
          return {
            status: "completed",
            proposal: { summaryText: editorHandoffSummary(turn.text) },
            relatedProposals: turn.proposals,
          };
        }

        if (attempt === 1) {
          throw new Error("google_business_profile_ai_reply_required");
        }

        messages.push(
          { role: "assistant", content: turn.text || "" },
          {
            role: "user",
            content:
              "The reply still needs a comment. Return JSON only with a comment of at least 1 character.",
          },
        );

        continue;
      }

      proposal = parsed;
      relatedProposals = turn.proposals.length ? turn.proposals : undefined;
      break;
    }

    if (!proposal) throw new Error("google_business_profile_ai_invalid_json");

    logger.debug(
      {
        actionId: input.actionId,
        durationMs: Date.now() - started,
        hasComment: Boolean(proposal.comment?.trim()),
      },
      "Google Business Profile reply AI generate completed",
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
      "Google Business Profile reply AI generate failed",
    );

    throw error;
  }
}
