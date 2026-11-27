import type { AskUserInput } from "@hacado/types/ai";
import type { ReactNode } from "react";

export type AskUserInputChange = (value: string, label?: string) => void;

export type AskUserInputRenderer = (
  input: AskUserInput,
  value: string,
  onChange: AskUserInputChange,
  disabled?: boolean,
) => ReactNode;

/** Compose platform fields with optional extra kind → renderer maps (e.g. apps). */
export function composeAskUserInputRenderer(
  platformRenderer: AskUserInputRenderer,
  ...extraRenderers: Array<Record<string, AskUserInputRenderer> | undefined>
): AskUserInputRenderer {
  const extras: Record<string, AskUserInputRenderer> = {};

  for (const map of extraRenderers) {
    if (map) Object.assign(extras, map);
  }

  return (input, value, onChange, disabled) => {
    const extra = extras[input.kind];

    if (extra) return extra(input, value, onChange, disabled);

    return platformRenderer(input, value, onChange, disabled);
  };
}
