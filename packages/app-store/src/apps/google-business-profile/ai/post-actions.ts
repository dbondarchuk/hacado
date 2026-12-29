import type { GoogleBusinessProfileAdminKeys } from "../translations/types";

export type GbpPostAiActionId =
  | "write_post"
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
    id: "shorten_post",
    labelKey: "ai.actions.shortenPost",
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
