import type { AllKeys } from "@hacado/i18n";
import type { AskUserRequest } from "@hacado/types/ai";

export const GBP_POST_AI_SSE_PROGRESS =
  "google-business-profile-ai.progress" as const;

export const GBP_POST_AI_SSE_DELTA =
  "google-business-profile-ai.delta" as const;

export const GBP_POST_AI_SSE_ASK_USER =
  "google-business-profile-ai.ask-user" as const;

export type GbpPostAiProgressPayload = {
  phase: "preparing" | "generating" | "parsing" | "tool";
  label: string;
  labelKey?: AllKeys;
  tool?: string;
  stepPhase?: "start" | "done";
};

export type GbpPostAiDeltaPayload = {
  text: string;
};

export type GbpPostAiAskUserPayload = AskUserRequest;
