import type { GoogleBusinessProfileAdminKeys } from "../translations/types";

export type GbpPostAiActionId =
  | "write_post"
  | "rewrite_post"
  | "friendlier_post"
  | "professional_post"
  | "shorten_post"
  | "custom_instruction";

export type GbpPostAiAction = {
  id: GbpPostAiActionId;
  labelKey: GoogleBusinessProfileAdminKeys;
  message: string;
};

export const GBP_POST_AI_ACTIONS: GbpPostAiAction[] = [
  {
    id: "write_post",
    labelKey: "ai.actions.writePost",
    message:
      "Write a complete Google Business Profile post from the current draft and the instruction.",
  },
  {
    id: "rewrite_post",
    labelKey: "ai.actions.rewrite",
    message:
      "Rewrite the current Google post with a different opening. Keep the same facts.",
  },
  {
    id: "friendlier_post",
    labelKey: "ai.actions.friendlier",
    message: "Rewrite the current Google post in a friendlier, warmer tone.",
  },
  {
    id: "professional_post",
    labelKey: "ai.actions.makeProfessional",
    message: "Rewrite the current Google post in a more professional tone.",
  },
  {
    id: "shorten_post",
    labelKey: "ai.actions.shorten",
    message: "Shorten the current Google post while keeping the main point.",
  },
  {
    id: "custom_instruction",
    labelKey: "ai.actions.customInstruction",
    message: "Follow the user's custom instruction for this Google post.",
  },
];

export function getGbpPostAiAction(
  actionId: string,
): GbpPostAiAction | undefined {
  return GBP_POST_AI_ACTIONS.find((action) => action.id === actionId);
}

export const GBP_POST_AI_TOOLBAR_ACTIONS = GBP_POST_AI_ACTIONS.filter(
  (action) => action.id !== "custom_instruction",
);
