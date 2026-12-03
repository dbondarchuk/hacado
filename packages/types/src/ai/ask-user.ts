export type AskUserKind = "clarification" | "confirmation" | "preference";

export type AskUserInputKind =
  | "text"
  | "textarea"
  | "options"
  | "datetime"
  | "date"
  | "customer"
  | "member"
  | "page"
  | "asset"
  | "service"
  | "addon"
  | "giftCardDesign"
  | "emailTemplate"
  | "promoCode"
  | "syncedPayment";

export type AskUserOption = {
  label: string;
  value: string;
};

export type AskUserInput = {
  kind: AskUserInputKind;
  name: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  options?: AskUserOption[];
};

export type AskUserRequest = {
  question: string;
  reason: string;
  required: boolean;
  kind: AskUserKind;
  options?: AskUserOption[];
  allowCustomAnswer?: boolean;
  input?: AskUserInput;
  inputs?: AskUserInput[];
};
