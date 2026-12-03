import type { AllKeys } from "@hacado/i18n";
import type { AskUserRequest } from "@hacado/types/ai";

export const APPOINTMENT_REMINDERS_AI_SSE_PROGRESS =
  "appointment-reminders-ai.progress" as const;

export const APPOINTMENT_REMINDERS_AI_SSE_DELTA =
  "appointment-reminders-ai.delta" as const;

export const APPOINTMENT_REMINDERS_AI_SSE_ASK_USER =
  "appointment-reminders-ai.ask-user" as const;

export type AppointmentRemindersAiProgressPayload = {
  phase: "preparing" | "generating" | "parsing" | "tool";
  label: string;
  labelKey?: AllKeys;
  tool?: string;
  stepPhase?: "start" | "done";
};

export type AppointmentRemindersAiDeltaPayload = {
  text: string;
};

export type AppointmentRemindersAiAskUserPayload = AskUserRequest;
