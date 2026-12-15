import type { AllKeys } from "@hacado/i18n";
import type { AskUserRequest } from "@hacado/types/ai";
import type { AvoProposal } from "./types";

export const AVO_SSE_PROGRESS = "avo.progress" as const;
export const AVO_SSE_DELTA = "avo.delta" as const;
export const AVO_SSE_ASK_USER = "avo.ask-user" as const;
export const AVO_SSE_PROPOSAL = "avo.proposal" as const;
export const AVO_SSE_MEDIA = "avo.media" as const;

export type AvoProgressPayload = {
  phase: "preparing" | "thinking" | "tool" | "parsing" | "scope" | "agent";
  label: string;
  labelKey?: AllKeys;
  tool?: string;
  stepPhase?: "start" | "done";
};

export type AvoDeltaPayload = {
  text: string;
};

export type AvoAskUserPayload = AskUserRequest;

export type AvoProposalPayload = {
  proposal: AvoProposal;
};
