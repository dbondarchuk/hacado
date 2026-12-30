import type { GoogleBusinessProfileAdminKeys } from "../translations/types";

export type GbpReplyAiActionId =
  | "write_reply"
  | "rewrite_reply"
  | "friendlier_reply"
  | "professional_reply"
  | "shorten_reply"
  | "custom_instruction";

export type GbpReplyAiAction = {
  id: GbpReplyAiActionId;
  labelKey: GoogleBusinessProfileAdminKeys;
  message: string;
};

export const GBP_REPLY_AI_ACTIONS: GbpReplyAiAction[] = [
  {
    id: "write_reply",
    labelKey: "ai.actions.writeReply",
    message: "Write a public owner reply to this Google review.",
  },
  {
    id: "rewrite_reply",
    labelKey: "ai.actions.rewrite",
    message:
      "Rewrite the current reply with a different opening. Keep the same facts.",
  },
  {
    id: "friendlier_reply",
    labelKey: "ai.actions.friendlier",
    message: "Rewrite the current reply in a friendlier, warmer tone.",
  },
  {
    id: "professional_reply",
    labelKey: "ai.actions.makeProfessional",
    message: "Rewrite the current reply in a more professional tone.",
  },
  {
    id: "shorten_reply",
    labelKey: "ai.actions.shorten",
    message: "Shorten the current reply while keeping the main point.",
  },
  {
    id: "custom_instruction",
    labelKey: "ai.actions.customInstruction",
    message:
      "Follow the user's custom instruction for this Google review reply.",
  },
];

export function getGbpReplyAiAction(
  actionId: string,
): GbpReplyAiAction | undefined {
  return GBP_REPLY_AI_ACTIONS.find((action) => action.id === actionId);
}

export const GBP_REPLY_AI_TOOLBAR_ACTIONS = GBP_REPLY_AI_ACTIONS.filter(
  (action) => action.id !== "custom_instruction",
);
