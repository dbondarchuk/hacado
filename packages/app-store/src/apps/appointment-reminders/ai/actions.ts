import type { AppointmentRemindersAdminKeys } from "../translations/types";

export type AppointmentReminderAiActionId =
  | "generate_reminder"
  | "remind_before"
  | "follow_up_after"
  | "limit_audience"
  | "custom_instruction";

export type AppointmentReminderAiAction = {
  id: AppointmentReminderAiActionId;
  labelKey: AppointmentRemindersAdminKeys;
  message: string;
};

export const APPOINTMENT_REMINDER_AI_ACTIONS: AppointmentReminderAiAction[] = [
  {
    id: "generate_reminder",
    labelKey: "ai.actions.generateReminder",
    message:
      "Draft a complete reminder or follow-up: name, when it sends, who it is for, and email or text.",
  },
  {
    id: "remind_before",
    labelKey: "ai.actions.remindBefore",
    message:
      "Set this to send before the appointment starts. Choose a time offset or a clock time, and name it to match.",
  },
  {
    id: "follow_up_after",
    labelKey: "ai.actions.followUpAfter",
    message:
      "Set this to send after the appointment ends. Choose a time offset or a clock time, and name it to match.",
  },
  {
    id: "limit_audience",
    labelKey: "ai.actions.limitAudience",
    message:
      "Limit who receives this message using the customer's number of confirmed appointments.",
  },
  {
    id: "custom_instruction",
    labelKey: "ai.actions.customInstruction",
    message: "Follow the user's custom instruction for this reminder.",
  },
];

export function getAppointmentReminderAiAction(
  actionId: string,
): AppointmentReminderAiAction | undefined {
  return APPOINTMENT_REMINDER_AI_ACTIONS.find(
    (action) => action.id === actionId,
  );
}
