import type { FormsAdminKeys } from "../translations/types";

export type FormAiActionId =
  | "generate_form"
  | "add_fields"
  | "rewrite_copy"
  | "suggest_required"
  | "simplify"
  | "custom_instruction";

export type FormAiAction = {
  id: FormAiActionId;
  labelKey: FormsAdminKeys;
  /** Default user-facing instruction when no custom text is provided. */
  message: string;
};

export const FORM_AI_ACTIONS: FormAiAction[] = [
  {
    id: "generate_form",
    labelKey: "ai.actions.generateForm",
    message:
      "Draft a complete form with a name and the fields needed for this request.",
  },
  {
    id: "add_fields",
    labelKey: "ai.actions.addFields",
    message:
      "Add the fields this request needs. Keep the existing fields and return the full field list.",
  },
  {
    id: "rewrite_copy",
    labelKey: "ai.actions.rewriteCopy",
    message:
      "Rewrite field labels and descriptions. Keep field names, types, required flags, and data.",
  },
  {
    id: "suggest_required",
    labelKey: "ai.actions.suggestRequired",
    message:
      "Choose which fields should be required. Keep everything else the same and return the full field list.",
  },
  {
    id: "simplify",
    labelKey: "ai.actions.simplify",
    message:
      "Shorten this form. Return a smaller full field list that still covers the request.",
  },
  {
    id: "custom_instruction",
    labelKey: "ai.actions.customInstruction",
    message: "Follow the user's custom instruction for this form.",
  },
];

export function getFormAiAction(actionId: string): FormAiAction | undefined {
  return FORM_AI_ACTIONS.find((action) => action.id === actionId);
}
