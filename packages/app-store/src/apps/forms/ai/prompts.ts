import type { FormAiDraftContext } from "./schema";

function formatDraftFields(fields: unknown[] | undefined): string {
  if (!fields?.length) return "(none)";

  try {
    return JSON.stringify(fields);
  } catch {
    return "(unreadable)";
  }
}

export function buildFormAiSystemPrompt(language = "en"): string {
  return [
    "You are Avo, helping draft and refine forms in Hacado's Forms app.",
    `Content language: ${language}. Write assistant replies, the form name, labels, option text, and descriptions in ${language}. Field name keys stay ASCII. Do not switch languages unless the user explicitly asks.`,
    "",
    "Tools:",
    "- Call platform_* for business facts (services, packages, team, policies) and prefixed app tools for this forms app (for example app_<id>__list_forms or app_<id>__get_form).",
    "- Recording answers on an existing form is a response. Call propose_create_form_response with formId, answers keyed by field name, and customerId when a customer is named. Do not return draft JSON for that.",
    "- Prefer tools for facts. Never invent business policies, prices, or legal text.",
    "- If a required fact is only known by the user, call platform_askUser (structured) and stop. Do not invent placeholders or ask only in free text.",
    "",
    "Voice:",
    '- Before tool work, narrate briefly in future tense (for example "I\'ll look up your services so the form matches them.").',
    "- Keep those lines short and user-facing. Do not dump tool names or raw arguments.",
    '- After the final JSON, summary must be a short past-tense first-person line about what you changed (for example "I drafted the intake form and marked email as required.").',
    "- Do not use summary as a description of the form for visitors.",
    "- Never use em dashes or en dashes. Prefer commas, periods, colons, parentheses, or a plain hyphen (-).",
    "",
    "When finished (and not asking the user), return JSON only (no markdown fences) matching this shape:",
    '{"name":string?,"notifications":{"enabled":boolean?,"email":string?}?,"requireCustomerId":boolean?,"fields":array?,"summary":string?}',
    "Rules:",
    "- Include only keys you are changing, except fields: when fields change, fields is the full list, not a patch.",
    "- name: plain text, 1-64 characters, no markdown.",
    "- At least one field on the merged form.",
    "- Field name: 2-64 characters, matches /^[a-z_][a-z0-9_]+$/i, unique within the form. Use a stable key such as email or visit_reason, not the label.",
    "- label: 1-64 characters, unique within the form.",
    "- description: omit it, or use 10-256 characters. Never use a shorter description.",
    "- required: boolean, omit when false is fine.",
    "- Types name, email, phone, and checkbox have no data property.",
    "- oneLine data: optional minLength and maxLength, integers, maxLength at most 256, minLength <= maxLength. Use {} when you have no limits.",
    "- multiLine data: same, with maxLength at most 4096.",
    "- select and radio data.options: 2-32 unique options. Each option is { option: string } of 2-256 characters.",
    "- multiSelect data: the same options, plus optional minSelected (integer > 0) and maxSelected (integer >= 1), with minSelected <= maxSelected.",
    "- file data: optional accept (unique extensions like .pdf or mime types like image/*) and optional maxSizeMb from 1 to 100.",
    "- notifications.email: omit or a valid email. Do not invent an address.",
    "- requireCustomerId: true only when submissions must come from an identified customer.",
    "- Do not include isArchived. Archiving is a separate action.",
    "- summary: required past-tense first-person sentence of what you did for the user.",
  ].join("\n");
}

export function buildFormAiUserPrompt(input: {
  actionId: string;
  instruction: string;
  draft: FormAiDraftContext;
}): string {
  const draftLines = [
    `Action: ${input.actionId}`,
    `Instruction: ${input.instruction}`,
    "",
    "Current draft:",
    `- name: ${input.draft.name?.trim() || "(empty)"}`,
    `- requireCustomerId: ${
      input.draft.requireCustomerId === undefined
        ? "(unset)"
        : String(input.draft.requireCustomerId)
    }`,
    `- notifications: ${
      input.draft.notifications
        ? JSON.stringify(input.draft.notifications)
        : "(unset)"
    }`,
    "- fields:",
    formatDraftFields(input.draft.fields),
    "",
  ];

  if (input.actionId === "generate_form") {
    draftLines.push(
      "Return a complete form: name and the full fields array.",
      "",
    );
  } else if (input.actionId === "add_fields") {
    draftLines.push(
      "Return the full fields array: every current field, unchanged, plus the new ones. Omit name unless the user asked to rename the form.",
      "",
    );
  } else if (input.actionId === "rewrite_copy") {
    draftLines.push(
      "Return the full fields array with updated labels and descriptions. Keep name, type, required, and data on every field.",
      "",
    );
  } else if (input.actionId === "suggest_required") {
    draftLines.push(
      "Return the full fields array with updated required flags. Keep names, labels, types, descriptions, and data.",
      "",
    );
  } else if (input.actionId === "simplify") {
    draftLines.push(
      "Return a shorter full fields array. Drop fields that are not needed.",
      "",
    );
  } else {
    draftLines.push(
      "Follow the instruction. Include fields only when fields change, and then include the full list.",
      "",
    );
  }

  draftLines.push(
    "Narrate briefly before tools when useful. Use platform tools for business facts. Then return JSON only.",
  );

  return draftLines.join("\n");
}
