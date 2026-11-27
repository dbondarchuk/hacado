"use client";

import type { AskUserInputRenderer } from "@hacado/ui-admin-kit/ai";
import { composeAskUserInputRenderer } from "@hacado/ui-admin-kit/ai";
import { GiftCardStudioAskUserInputs } from "./apps/gift-card-studio/ai/ask-user-inputs";
import { GIFT_CARD_STUDIO_APP_NAME } from "./apps/gift-card-studio/const";

/** App-owned ask-user input kinds, keyed by app name then input kind. */
export const AppAskUserInputs: Record<
  string,
  Record<string, AskUserInputRenderer>
> = {
  [GIFT_CARD_STUDIO_APP_NAME]: GiftCardStudioAskUserInputs,
};

export function getAppAskUserInputRenderers(): Record<
  string,
  AskUserInputRenderer
> {
  const merged: Record<string, AskUserInputRenderer> = {};

  for (const kinds of Object.values(AppAskUserInputs)) {
    Object.assign(merged, kinds);
  }

  return merged;
}

/** Platform ask-user fields plus every app-exported input kind. */
export function createAppAskUserInputRenderer(
  platformRenderer: AskUserInputRenderer,
): AskUserInputRenderer {
  return composeAskUserInputRenderer(
    platformRenderer,
    getAppAskUserInputRenderers(),
  );
}
