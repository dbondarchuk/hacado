import type { AvoProposal } from "@hacado/ai-avo/contracts";
import type { AskUserRequest } from "@hacado/types/ai";
import * as z from "zod";
import { GBP_REVIEW_REPLY_MAX } from "../models";

export const gbpReplyAiProposalSchema = z.object({
  comment: z.string().min(1).max(GBP_REVIEW_REPLY_MAX).optional(),
  summaryText: z.string().max(500).optional(),
});

export type GbpReplyAiProposal = z.infer<typeof gbpReplyAiProposalSchema>;

export type GbpReplyAiDraftContext = {
  reviewId: string;
  author: string;
  rating: number;
  reviewComment: string;
  reply?: string;
};

export type GbpReplyAiRunResult =
  | {
      status: "completed";
      proposal: GbpReplyAiProposal;
      relatedProposals?: AvoProposal[];
    }
  | {
      status: "waiting_for_user";
      askUser: AskUserRequest;
      text?: string;
      relatedProposals?: AvoProposal[];
    };

export function parseGbpReplyAiProposalText(text: string): GbpReplyAiProposal {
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

  return gbpReplyAiProposalSchema.parse(parsed);
}
