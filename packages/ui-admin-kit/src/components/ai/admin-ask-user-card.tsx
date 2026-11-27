"use client";

import type { AskUserRequest } from "@hacado/types/ai";
import { renderAdminAskUserInput } from "@hacado/ui-admin/ai-ask-user-fields";
import { AiAskUserCard } from "./ask-user-card";
import type { AskUserInputRenderer } from "./ask-user-input-registry";

export function AdminAiAskUserCard(props: {
  askUser: AskUserRequest;
  onAnswer: (answer: string) => void;
  onSkip?: () => void;
  disabled?: boolean;
  /** Override input rendering (e.g. platform + app-exported kinds). */
  renderInput?: AskUserInputRenderer;
}) {
  return (
    <AiAskUserCard
      {...props}
      renderInput={props.renderInput ?? renderAdminAskUserInput}
    />
  );
}
