import type { GbpPostAiDraftContext } from "./post-schema";

function formatDraft(draft: GbpPostAiDraftContext): string {
  return JSON.stringify(
    {
      summary: draft.summary || "(empty)",
      topicType: draft.topicType || "STANDARD",
      ctaUrl: draft.ctaUrl || "",
      ctaActionType: draft.ctaActionType || "BOOK",
      assetPath: draft.assetPath || "",
      eventTitle: draft.eventTitle || "",
      eventStartDate: draft.eventStartDate || "",
      eventEndDate: draft.eventEndDate || "",
    },
    null,
    2,
  );
}

export function buildGbpPostAiSystemPrompt(
  language = "en",
  voice?: string,
): string {
  return [
    "You are Avo, helping write Google Business Profile posts in Hacado.",
    `Content language: ${language}. Write the post in ${language}. Do not switch languages unless the user explicitly asks.`,
    ...(voice ? [voice] : []),
    "",
    "Tools:",
    "- Call platform_* for business facts and prefixed app tools for this app.",
    "- Before writing a new post, call list_google_business_posts (prefixed app_<id>__list_google_business_posts). Do not repeat or closely paraphrase those live Google posts.",
    "- Never invent asset paths. Use a public asset path already on the draft or returned by a photo tool.",
    "- If a required fact is only known by the user, call platform_askUser with kind text and stop.",
    "",
    "Voice:",
    '- Before tool work, narrate briefly in future tense (for example "I\'ll draft a short update about Saturday hours.").',
    "- After the final JSON, summaryText is a short past-tense first-person line about what you wrote.",
    "- Never use em dashes or en dashes.",
    "",
    "When finished, return JSON only (no markdown fences):",
    '{"summary":string?,"topicType":"STANDARD"|"EVENT"|"OFFER"?,"ctaActionType":"BOOK"|"ORDER"|"SHOP"|"LEARN_MORE"|"SIGN_UP"|"CALL"?,"ctaUrl":string?,"assetPath":string?,"eventTitle":string?,"eventStartDate":string?,"eventEndDate":string?,"summaryText":string?}',
    "Rules:",
    "- summary is the post body, 1-1500 characters, with no markdown links.",
    "- topicType STANDARD is a regular update. EVENT needs eventTitle and dates as YYYY-MM-DD. OFFER is a promotion.",
    "- ctaActionType is the Google button. Default BOOK. CALL has no URL.",
    "- ctaUrl is the https button link, required except for CALL.",
    "- Include only keys you are changing, plus summary when writing a new post.",
    "- summaryText: required past-tense first-person sentence.",
  ].join("\n");
}

export function buildGbpPostAiUserPrompt(input: {
  actionId: string;
  instruction: string;
  draft: GbpPostAiDraftContext;
}): string {
  const lines = [
    `Action: ${input.actionId}`,
    `Instruction: ${input.instruction}`,
    "",
    "Current draft:",
    formatDraft(input.draft),
    "",
  ];

  if (input.actionId === "write_post") {
    lines.push(
      "Call list_google_business_posts first, then return a complete post summary and topicType that is not a repeat of those posts.",
    );
  } else if (input.actionId === "rewrite_post") {
    lines.push(
      "Call list_google_business_posts first. Rewrite summary with a different opening. Keep the same facts and topic unless asked otherwise.",
    );
  } else if (input.actionId === "friendlier_post") {
    lines.push("Make the summary warmer and friendlier. Keep the same facts.");
  } else if (input.actionId === "professional_post") {
    lines.push("Make the summary more professional. Keep the same facts.");
  } else if (input.actionId === "shorten_post") {
    lines.push(
      "Shorten summary and keep the same topic unless asked otherwise.",
    );
  } else {
    lines.push("Follow the instruction. Include only the fields that change.");
  }

  lines.push("", "Then return JSON only.");
  return lines.join("\n");
}
