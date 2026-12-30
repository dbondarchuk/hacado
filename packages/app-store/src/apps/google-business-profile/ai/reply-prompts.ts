import { GBP_REVIEW_REPLY_MAX } from "../models";
import type { GbpReplyAiDraftContext } from "./reply-schema";

export function buildGbpReplyAiSystemPrompt(
  language = "en",
  voice?: string,
): string {
  return [
    "You are Avo, helping write public Google Business Profile owner replies in Hacado.",
    `Content language: ${language}. Write the reply in ${language}. Do not switch languages unless the user explicitly asks.`,
    ...(voice ? [voice] : []),
    "",
    "Tools:",
    "- Call platform_* for business facts and prefixed app tools for this app.",
    "- Call list_google_business_posts when you need recent public posts for voice or facts. Do not copy those posts into the reply.",
    "- Be polite, specific, and brief. Do not invent offers, prices, or promises.",
    "- If a required fact is only known by the user, call platform_askUser with kind text and stop.",
    "",
    "Voice:",
    '- Before tool work, narrate briefly in future tense (for example "I\'ll draft a short thank-you for this review.").',
    "- After the final JSON, summaryText is a short past-tense first-person line about what you wrote.",
    "- Never use em dashes or en dashes.",
    "",
    "When finished, return JSON only (no markdown fences):",
    '{"comment":string?,"summaryText":string?}',
    "Rules:",
    `- comment is the public owner reply, 1-${GBP_REVIEW_REPLY_MAX} characters.`,
    "- Include comment when writing or rewriting a reply.",
    "- summaryText: required past-tense first-person sentence.",
  ].join("\n");
}

export function buildGbpReplyAiUserPrompt(input: {
  actionId: string;
  instruction: string;
  draft: GbpReplyAiDraftContext;
}): string {
  const lines = [
    `Action: ${input.actionId}`,
    `Instruction: ${input.instruction}`,
    "",
    "Review:",
    `Author: ${input.draft.author}`,
    `Rating: ${input.draft.rating}`,
    `Comment: ${input.draft.reviewComment || "(no comment)"}`,
    `Current reply: ${input.draft.reply?.trim() || "(empty)"}`,
    "",
  ];

  if (input.actionId === "write_reply") {
    lines.push("Write a complete public owner reply for this review.");
  } else if (input.actionId === "rewrite_reply") {
    lines.push(
      "Rewrite the current reply with a different opening. Keep the same facts.",
    );
  } else if (input.actionId === "friendlier_reply") {
    lines.push("Make the reply warmer and friendlier. Keep the same facts.");
  } else if (input.actionId === "professional_reply") {
    lines.push("Make the reply more professional. Keep the same facts.");
  } else if (input.actionId === "shorten_reply") {
    lines.push("Shorten the reply and keep the same point.");
  } else {
    lines.push("Follow the instruction.");
  }

  lines.push("", "Then return JSON only.");
  return lines.join("\n");
}
