import type { AvoProposal } from "@hacado/ai-avo/contracts";
import type { AskUserRequest } from "@hacado/types/ai";
import * as z from "zod";
import {
  GBP_POST_SUMMARY_MAX,
  gbpPostCtaActionSchema,
  gbpPostTopicSchema,
} from "../models";

export const gbpPostAiProposalSchema = z.object({
  summary: z.string().min(1).max(GBP_POST_SUMMARY_MAX).optional(),
  topicType: gbpPostTopicSchema.optional(),
  ctaUrl: z.string().optional(),
  ctaActionType: gbpPostCtaActionSchema.optional(),
  assetPath: z.string().optional(),
  eventTitle: z.string().optional(),
  eventStartDate: z.string().optional(),
  eventEndDate: z.string().optional(),
  summaryText: z.string().max(500).optional(),
});

export type GbpPostAiProposal = z.infer<typeof gbpPostAiProposalSchema>;

export type GbpPostAiDraftContext = {
  summary?: string;
  topicType?: z.infer<typeof gbpPostTopicSchema>;
  ctaUrl?: string;
  ctaActionType?: z.infer<typeof gbpPostCtaActionSchema>;
  assetPath?: string;
  eventTitle?: string;
  eventStartDate?: string;
  eventEndDate?: string;
};

export type GbpPostAiRunResult =
  | {
      status: "completed";
      proposal: GbpPostAiProposal;
      relatedProposals?: AvoProposal[];
    }
  | {
      status: "waiting_for_user";
      askUser: AskUserRequest;
      text?: string;
      relatedProposals?: AvoProposal[];
    };

export function parseGbpPostAiProposalText(text: string): GbpPostAiProposal {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/m.exec(trimmed);
  const raw = (fenced?.[1] ?? trimmed).trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) {
      throw new Error("google_business_profile_ai_invalid_json");
    }

    parsed = JSON.parse(raw.slice(start, end + 1));
  }

  return gbpPostAiProposalSchema.parse(parsed);
}

export function mergeGbpPostAiProposal(
  draft: GbpPostAiDraftContext,
  proposal: GbpPostAiProposal,
): GbpPostAiDraftContext {
  return {
    summary: proposal.summary ?? draft.summary,
    topicType: proposal.topicType ?? draft.topicType ?? "STANDARD",
    ctaUrl: proposal.ctaUrl ?? draft.ctaUrl,
    ctaActionType: proposal.ctaActionType ?? draft.ctaActionType ?? "BOOK",
    assetPath: proposal.assetPath ?? draft.assetPath,
    eventTitle: proposal.eventTitle ?? draft.eventTitle,
    eventStartDate: proposal.eventStartDate ?? draft.eventStartDate,
    eventEndDate: proposal.eventEndDate ?? draft.eventEndDate,
  };
}
