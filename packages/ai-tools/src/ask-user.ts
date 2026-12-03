import type {
  AskUserInput,
  AskUserInputKind,
  AskUserKind,
  AskUserOption,
  AskUserRequest,
} from "@hacado/types/ai";

const ASK_USER_KINDS = new Set<AskUserKind>([
  "clarification",
  "confirmation",
  "preference",
]);

const ASK_USER_INPUT_KINDS = new Set<AskUserInputKind>([
  "text",
  "textarea",
  "options",
  "datetime",
  "date",
  "customer",
  "member",
  "page",
  "asset",
  "service",
  "addon",
  "giftCardDesign",
  "emailTemplate",
  "promoCode",
  "syncedPayment",
]);

const askUserInputSchema = {
  type: "object",
  properties: {
    kind: { type: "string", enum: [...ASK_USER_INPUT_KINDS] },
    name: { type: "string" },
    label: { type: "string" },
    required: { type: "boolean" },
    placeholder: { type: "string" },
    options: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          value: { type: "string" },
        },
        required: ["label", "value"],
        additionalProperties: false,
      },
    },
  },
  required: ["kind", "name", "label"],
  additionalProperties: false,
} as const;

export const ASK_USER_INPUT_JSON_SCHEMA = askUserInputSchema;

function parseOptions(value: unknown): AskUserOption[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;

  const options = value
    .map((item) => {
      if (!item || typeof item !== "object") return null;

      const record = item as Record<string, unknown>;
      const label = typeof record.label === "string" ? record.label.trim() : "";
      const optionValue =
        typeof record.value === "string" ? record.value.trim() : "";

      if (!label || !optionValue) return null;

      return { label, value: optionValue };
    })
    .filter((option): option is AskUserOption => Boolean(option));

  return options.length ? options : undefined;
}

function parseAskUserInput(value: unknown): AskUserInput | null {
  if (!value || typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  const kind = record.kind;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const label = typeof record.label === "string" ? record.label.trim() : "";

  if (!name || !label) return null;
  if (
    typeof kind !== "string" ||
    !ASK_USER_INPUT_KINDS.has(kind as AskUserInputKind)
  ) {
    return null;
  }

  return {
    kind: kind as AskUserInputKind,
    name,
    label,
    required:
      typeof record.required === "boolean" ? record.required : undefined,
    placeholder:
      typeof record.placeholder === "string"
        ? record.placeholder.trim()
        : undefined,
    options: parseOptions(record.options),
  };
}

function parseAskUserInputs(value: unknown): AskUserInput[] | undefined {
  if (!Array.isArray(value) || !value.length) return undefined;

  const inputs = value
    .map((item) => parseAskUserInput(item))
    .filter((item): item is AskUserInput => Boolean(item));

  return inputs.length ? inputs : undefined;
}

/** Validate / normalize platform_askUser tool arguments. */
export function parseAskUserArgs(
  args: Record<string, unknown>,
): AskUserRequest | null {
  const question =
    typeof args.question === "string" ? args.question.trim() : "";

  const reason = typeof args.reason === "string" ? args.reason.trim() : "";
  const kind = args.kind;

  if (!question || !reason) return null;

  if (typeof kind !== "string" || !ASK_USER_KINDS.has(kind as AskUserKind)) {
    return null;
  }

  if (typeof args.required !== "boolean") return null;

  const input = parseAskUserInput(args.input);

  return {
    question,
    reason,
    required: args.required,
    kind: kind as AskUserKind,
    options: parseOptions(args.options),
    allowCustomAnswer:
      typeof args.allowCustomAnswer === "boolean"
        ? args.allowCustomAnswer
        : undefined,
    input: input ?? undefined,
    inputs: parseAskUserInputs(args.inputs),
  };
}

export function executeAskUser(args: Record<string, unknown>): {
  askUser?: AskUserRequest;
  error?: string;
} {
  const parsed = parseAskUserArgs(args);
  if (!parsed) {
    return {
      error:
        "Invalid askUser arguments. Require question, reason, required (boolean), and kind (clarification|confirmation|preference).",
    };
  }

  return { askUser: parsed };
}
