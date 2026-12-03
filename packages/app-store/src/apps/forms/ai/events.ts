import type { AllKeys } from "@hacado/i18n";
import type { AskUserRequest } from "@hacado/types/ai";

/** Forms-owned process SSE event names (not platform vocabulary). */
export const FORMS_AI_SSE_PROGRESS = "forms-ai.progress" as const;
export const FORMS_AI_SSE_DELTA = "forms-ai.delta" as const;
export const FORMS_AI_SSE_ASK_USER = "forms-ai.ask-user" as const;

export type FormsAiProgressPayload = {
  phase: "preparing" | "generating" | "parsing" | "tool";
  label: string;
  /** Full AllKeys for unnamespaced `useI18n()`. */
  labelKey?: AllKeys;
  tool?: string;
  stepPhase?: "start" | "done";
};

export type FormsAiDeltaPayload = {
  text: string;
};

export type FormsAiAskUserPayload = AskUserRequest;
