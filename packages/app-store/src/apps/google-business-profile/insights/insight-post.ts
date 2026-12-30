import type { GbpPostAiDraftContext } from "../ai/post-schema";
import {
  GBP_POST_CTA_ACTIONS,
  gbpPostTopicSchema,
  type GbpPostCtaAction,
} from "../models";

/** Heading for a prepared Google post: event title, else the first complete sentence. */
export function googlePostInsightPresentation(
  summary: string,
  eventTitle?: string,
): { title: string; markdown: string } {
  const text = summary.trim();
  const heading = eventTitle?.trim();
  if (heading) {
    return { title: heading, markdown: text };
  }

  const title = firstCompleteSentence(text);
  const rest = text.startsWith(title) ? text.slice(title.length).trim() : text;

  return { title, markdown: rest };
}

function firstCompleteSentence(text: string): string {
  const match = /^.+?[.!?…](?:["”')\]]+)?(?=\s|$)/u.exec(text);
  if (match?.[0]) {
    return match[0].trim();
  }

  return text;
}

const GBP_POST_STOPWORDS = new Set([
  "about",
  "also",
  "from",
  "have",
  "into",
  "just",
  "more",
  "only",
  "over",
  "such",
  "than",
  "that",
  "their",
  "them",
  "they",
  "this",
  "what",
  "when",
  "which",
  "will",
  "with",
  "your",
]);

const GBP_POST_SPELLING: Array<[RegExp, string]> = [
  [/specialis/g, "specializ"],
  [/manicur(?:es)?/g, "manicure"],
];

export function gbpInsightPostTokens(text: string): Set<string> {
  let normalized = text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9']+/g, " ");

  for (const [pattern, replacement] of GBP_POST_SPELLING) {
    normalized = normalized.replace(pattern, replacement);
  }

  const tokens = new Set<string>();
  for (const raw of normalized.split(/\s+/)) {
    const word = raw.replace(/^'+|'+$/g, "");
    if (word.length < 4 || GBP_POST_STOPWORDS.has(word)) continue;

    const stemmed =
      word.length > 5 && word.endsWith("s") ? word.slice(0, -1) : word;

    tokens.add(stemmed);
  }

  return tokens;
}

export function gbpInsightPostSimilarity(left: string, right: string): number {
  const a = gbpInsightPostTokens(left);
  const b = gbpInsightPostTokens(right);
  if (!a.size || !b.size) {
    return 0;
  }

  let shared = 0;
  for (const token of a) {
    if (b.has(token)) shared += 1;
  }

  return shared / Math.min(a.size, b.size);
}

export function gbpInsightPostTooSimilar(
  candidate: string,
  existingPosts: string[],
  threshold = 0.5,
): boolean {
  return existingPosts.some(
    (post) => gbpInsightPostSimilarity(candidate, post) >= threshold,
  );
}

export function gbpInsightPostInstruction(input: {
  brief: string;
  bookingUrl?: string;
  detectorId?: string;
  avoidDraft?: string;
}): string {
  const brief =
    input.brief.trim() ||
    "Write a short Google Business Profile post for this business.";

  const parts = [
    brief,
    "Call list_google_business_posts and read the live Google posts before writing. Do not repeat or closely paraphrase them. Use a different hook, a different angle, and a different mix of details.",
    input.avoidDraft?.trim()
      ? `This draft was too similar to an existing Google post. Call list_google_business_posts if you have not, then rewrite with a clearly different opening and emphasis:\n${input.avoidDraft.trim()}`
      : "",
    input.detectorId === "seasonal"
      ? "This post is for the holiday or occasion in the verified facts. Make that occasion the focus. Only mention offers, hours, or events if the facts or owner's brief support them. Do not invent an offer or imply the business is open on the holiday."
      : "",
    input.bookingUrl
      ? `Include a BOOK button that links to ${input.bookingUrl}.`
      : "Include a BOOK call-to-action button.",
  ];

  return parts.filter(Boolean).join("\n");
}

export function gbpInsightPostCallToAction(url?: string): {
  actionType: "BOOK";
  url?: string;
} {
  const trimmed = url?.trim();
  if (trimmed) {
    return { actionType: "BOOK", url: trimmed };
  }

  return { actionType: "BOOK" };
}

export function gbpInsightPostDraftSeed(
  post: Record<string, unknown>,
): GbpPostAiDraftContext {
  const cta =
    post.callToAction && typeof post.callToAction === "object"
      ? (post.callToAction as { actionType?: unknown; url?: unknown })
      : undefined;

  const topic = gbpPostTopicSchema.safeParse(post.topicType);
  const action = GBP_POST_CTA_ACTIONS.includes(
    cta?.actionType as GbpPostCtaAction,
  )
    ? (cta!.actionType as GbpPostCtaAction)
    : "BOOK";

  return {
    summary: String(post.summary ?? ""),
    topicType: topic.success ? topic.data : "STANDARD",
    ctaActionType: action,
    ctaUrl: typeof cta?.url === "string" ? cta.url : "",
    assetPath: typeof post.assetPath === "string" ? post.assetPath : "",
    eventTitle: typeof post.eventTitle === "string" ? post.eventTitle : "",
    eventStartDate:
      typeof post.eventStartDate === "string" ? post.eventStartDate : "",
    eventEndDate:
      typeof post.eventEndDate === "string" ? post.eventEndDate : "",
  };
}
