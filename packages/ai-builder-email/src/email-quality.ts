import type {
  AITask,
  BuilderDocumentSettings,
  BuilderKind,
  DocumentProposal,
  DocumentSettingsProposal,
} from "@hacado/ai-builder-core";

const PLAIN_COPY_TYPES = new Set([
  "Text",
  "Heading",
  "Spacer",
  "Divider",
  "EmailLayout",
]);

const RICH_LAYOUT_TYPES = new Set([
  "Button",
  "Image",
  "Avatar",
  "Columns",
  "OnlineMeeting",
  "CustomHTML",
]);

export function proposalContainsMustache(
  proposal: DocumentProposal | undefined,
): boolean {
  if (!proposal?.operations.length) return false;

  return JSON.stringify(proposal.operations).includes("{{");
}

export function isValidOpsProposal(
  proposal: DocumentProposal | undefined,
): proposal is DocumentProposal {
  return (
    !!proposal && !proposal.warnings?.length && proposal.operations.length > 0
  );
}

function walkBlockTypes(node: unknown, types: string[]): void {
  if (!node || typeof node !== "object") return;

  if (Array.isArray(node)) {
    for (const item of node) walkBlockTypes(item, types);

    return;
  }

  const record = node as Record<string, unknown>;

  if (typeof record.type === "string" && record.type.trim()) {
    // Skip Plate inline nodes (p, h1, …) - email blocks use PascalCase catalog ids.
    if (/^[A-Z]/.test(record.type)) {
      types.push(record.type);
    }
  }

  for (const value of Object.values(record)) {
    if (value && typeof value === "object") {
      walkBlockTypes(value, types);
    }
  }
}

/** Collect block type names from add/set operations in a proposal. */
export function collectProposalBlockTypes(
  proposal: DocumentProposal | undefined,
): string[] {
  if (!proposal?.operations.length) return [];

  const types: string[] = [];

  for (const operation of proposal.operations) {
    const value = (operation as { value?: unknown }).value;
    if (!value || typeof value !== "object") continue;

    const record = value as Record<string, unknown>;
    const block =
      record.block && typeof record.block === "object" ? record.block : record;

    walkBlockTypes(block, types);
  }

  return types;
}

/**
 * True when a create proposal is basically Heading/Text (plus spacer/divider)
 * with no CTA, image, or layout containers.
 */
export function isPlainTextHeavyEmailProposal(
  proposal: DocumentProposal | undefined,
): boolean {
  if (!isValidOpsProposal(proposal)) return false;

  const types = collectProposalBlockTypes(proposal);
  if (!types.length) return true;

  const hasRich =
    types.some((type) => RICH_LAYOUT_TYPES.has(type)) ||
    types.filter((type) => type === "Container").length >= 2;

  if (hasRich) return false;

  const hasCopy = types.some((type) => type === "Text" || type === "Heading");

  return (
    hasCopy &&
    types.every(
      (type) =>
        PLAIN_COPY_TYPES.has(type) ||
        ["Container", "ConditionalContainer", "ForeachContainer"].includes(
          type,
        ),
    )
  );
}

/** Flag full-body creates whose copy consists entirely of headings. */
export function hasHeadingOnlyEmailCopy(
  proposal: DocumentProposal | undefined,
): boolean {
  if (!isValidOpsProposal(proposal)) return false;
  if (
    !proposal.operations.some((operation) => operation.type === "add-block")
  ) {
    return false;
  }

  const types = collectProposalBlockTypes(proposal);

  return (
    types.filter((type) => type === "Heading").length >= 2 &&
    !types.includes("Text")
  );
}

/** User only wants host-form subject/name changed - settings-only is enough. */
export function looksLikeSubjectOnlyAsk(message: string): boolean {
  const text = message.toLowerCase();
  if (!/\bsubject\b/.test(text)) return false;

  return !/\b(body|content|heading|section|block|layout|template|reminder|confirmation|create|build|write|design|generate|make)\b/.test(
    text,
  );
}

/** Clear ask to create/rebuild email body content (not just subject). */
export function looksLikeEmailBodyCreate(message: string): boolean {
  if (looksLikeSubjectOnlyAsk(message)) return false;

  const text = message.toLowerCase();

  return (
    /\b(create|build|write|design|generate|make|rebuild)\b/.test(text) ||
    /\b(reminder|confirmation|cancel(?:led|lation)?|reschedul)\b/.test(text)
  );
}

export function looksLikeAppointmentEmailAsk(message: string): boolean {
  return /\b(appointment|reminder|confirmation|cancel(?:led|lation)?|reschedul|booking|visit)\b/i.test(
    message,
  );
}

function settingsHasName(
  settingsProposal: DocumentSettingsProposal | undefined,
): boolean {
  const name = settingsProposal?.settings?.name;

  return typeof name === "string" && name.trim().length > 0;
}

/**
 * Incomplete when the user clearly asked for email body content and we still
 * have no ops, an appointment body with zero Mustache, a text-only layout, or
 * an empty template name that was not filled.
 *
 * Intentionally not limited to `document_generation`: create-style asks are
 * often classified as `document_editing`, and settings-only (name/subject)
 * must not count as done without body operations.
 */
type EmailQualityInput = {
  builder: BuilderKind;
  task: AITask;
  message: string;
  documentSettings?: BuilderDocumentSettings;
  proposal?: DocumentProposal;
  settingsProposal?: DocumentSettingsProposal;
  /** One-off customer messages may use verified facts and a simple layout. */
  directCustomerMessage?: boolean;
  requireCustomerPlaceholder?: boolean;
  requireGiftCardDetails?: boolean;
};

export function emailQualityIssues(
  input: EmailQualityInput,
  options?: { ignoreDesignIssues?: boolean },
): string[] {
  if (input.builder !== "email") return [];
  if (!input.directCustomerMessage && looksLikeSubjectOnlyAsk(input.message)) {
    return [];
  }

  if (
    !input.directCustomerMessage &&
    !looksLikeEmailBodyCreate(input.message)
  ) {
    return [];
  }

  const issues: string[] = [];

  if (!isValidOpsProposal(input.proposal)) issues.push("missing_body");

  const nameEmpty = !String(input.documentSettings?.name ?? "").trim();

  if (nameEmpty && !settingsHasName(input.settingsProposal)) {
    issues.push("missing_name");
  }

  if (!isValidOpsProposal(input.proposal)) return issues;

  if (
    !options?.ignoreDesignIssues &&
    !/\b(?:only|all)\s+(?:the\s+)?headings\b/i.test(input.message) &&
    hasHeadingOnlyEmailCopy(input.proposal)
  ) {
    issues.push("heading_only_copy");
  }

  if (input.directCustomerMessage) {
    const text = JSON.stringify(input.proposal.operations);
    if (
      input.requireCustomerPlaceholder &&
      !text.includes("{{customer.name}}")
    ) {
      issues.push("missing_customer_placeholder");
    }

    if (
      input.requireGiftCardDetails &&
      (!text.includes("{{giftCard.code}}") ||
        !text.includes("{{giftCard.amountLeftFormatted}}"))
    ) {
      issues.push("missing_gift_card_details");
    }

    return issues;
  }

  if (
    looksLikeAppointmentEmailAsk(input.message) &&
    !proposalContainsMustache(input.proposal)
  ) {
    issues.push("missing_appointment_variables");
  }

  if (
    !options?.ignoreDesignIssues &&
    isPlainTextHeavyEmailProposal(input.proposal)
  ) {
    issues.push("plain_layout");
  }

  return issues;
}

export function emailQualityIssue(
  input: EmailQualityInput,
): string | undefined {
  return emailQualityIssues(input)[0];
}

/** Summarize the checks without logging email copy, URLs, or variable values. */
export function emailQualityDiagnostics(input: EmailQualityInput) {
  const types = collectProposalBlockTypes(input.proposal);
  const blockTypeCounts = Object.fromEntries(
    [...new Set(types)].map((type) => [
      type,
      types.filter((item) => item === type).length,
    ]),
  );

  return {
    issues: emailQualityIssues(input),
    blockingIssues: emailQualityIssues(input, { ignoreDesignIssues: true }),
    blockTypes: [...new Set(types)],
    blockTypeCounts,
    operationCount: input.proposal?.operations.length ?? 0,
    hasMustache: proposalContainsMustache(input.proposal),
    hasName:
      !!String(input.documentSettings?.name ?? "").trim() ||
      settingsHasName(input.settingsProposal),
  };
}

export function emailNeedsQualityFix(input: EmailQualityInput): boolean {
  return !!emailQualityIssue(input);
}

/** Structural and required-variable issues remain blocking after retries. */
export function emailHasBlockingQualityIssue(
  input: EmailQualityInput,
): boolean {
  return emailQualityIssues(input, { ignoreDesignIssues: true }).length > 0;
}

export const EMAIL_QUALITY_NUDGE =
  'Email create is too plain or incomplete. Use Heading only for short titles and section labels; put greetings, sentences, descriptions, details and footers in Text blocks. For Text props.value use [{"type":"paragraph","content":[{"text":"Your body copy"}]}]. Build a cohesive email layout using Container / Spacer / Divider for sections, include a primary Button CTA when there is an action (prefer Mustache links from getTemplateArgs like {{manageLink}}, {{bookingLink}}, {{websiteUrl}}), and add Image/Avatar only via platform_searchStockImages when it helps. Keep the customer\'s requested visual direction or the style of suitable existing email templates. For appointments use Mustache: {{fields.name}}, {{service.name}}, {{dateTime.full}}, {{member.name}}, {{config.name}}. Via proposeDocumentSettings: set name when empty; prefer a Mustache subject when useful. Do not hard-code Preview samples.';
