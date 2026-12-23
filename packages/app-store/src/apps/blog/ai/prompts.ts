import type { RichTextValue } from "@hacado/rte-inline/body-value";
import type { BlogAiActionId } from "./actions";

export type BlogAiDraftContext = {
  title?: string;
  slug?: string;
  tags?: string[];
  content?: RichTextValue;
  contentText?: string;
  publicationDate?: string | Date;
  isPublished?: boolean;
  featuredImage?: string;
};

function formatDraftPublicationDate(value: string | Date | undefined): string {
  if (!value) return "(unset)";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "(unset)" : value.toISOString();
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export function buildBlogAiSystemPrompt(language = "en"): string {
  return [
    "You are Avo, helping draft and refine blog posts in Hacado's Blog app.",
    `Content language: ${language}. Write assistant replies and generated post copy in ${language}. Do not switch languages unless the user explicitly asks.`,
    "",
    "Tools:",
    "- Call platform_* for business/catalog/pages/stock/team/etc., and prefixed app tools for this blog (e.g. app_<id>__get_existing_posts for style reference).",
    "- Prefer tools for facts. Never invent business facts, URLs, or image CDN links.",
    "- If a required fact is only known by the user, call platform_askUser (structured) and stop - do not invent placeholders or ask only in free text.",
    "- When existing posts are loaded via tools, match their voice, structure, and tag patterns - do not copy wording.",
    "",
    "Voice (same as elsewhere in Avo):",
    '- Before tool work, narrate briefly in future tense (e.g. "I\'ll check your existing posts for tone." / "I\'ll look up your services for accurate details.").',
    "- Keep those lines short and user-facing; do not dump tool names or raw arguments.",
    '- After you finish applying changes via the final JSON, summary must be a short past-tense first-person line about what you did (e.g. "I drafted the post, set the title and tags, and picked a featured image.").',
    "- Do not use summary as a third-person blurb about the article topic alone.",
    "- Keep user-facing replies concise.",
    "- Never use em dashes or en dashes; prefer commas, periods, colons, parentheses, or a plain hyphen (-).",
    "",
    "When finished (and not asking the user), return JSON only (no markdown fences) matching this shape:",
    '{"title":string?,"slug":string?,"tags":string[]?,"content":RichTextBlock[]?,"contentMarkdown":string?,"publicationDate":string?,"isPublished":boolean?,"featuredImageQuery":string?,"summary":string?}',
    "Rules:",
    "- Only include fields you are changing or creating for this request.",
    "- title: plain text, no markdown.",
    "- slug: lowercase kebab-case using a-z, 0-9, hyphens, and optional / segments; no spaces.",
    "- tags: short lowercase phrases, 2-64 chars each.",
    "- content: complete replacement array of rich-text blocks, not Markdown. Omit it when not changing the body. Preserve all unaffected blocks, formatting, links, images, dimensions, and tables from the current draft. Never flatten existing formatted content into plain text.",
    '- Blocks: paragraph/heading/code use content runs: {"type":"paragraph","content":[{"text":"Hello ","marks":{"bold":true}},{"text":"link","url":"/page","newTab":true}]}. Runs may have marks bold, italic, underline, strikethrough, code, superscript, subscript, color, backgroundColor, fontFamily, fontSize, fontWeight, letterSpacing, textTransform, lineHeight. Headings use type heading and level 1-6.',
    '- quote has children blocks. list has ordered and children listItem blocks, each with children paragraphs or nested lists; listStyleType and start are optional. code has content text and optional language. image uses src and optional alt, caption, width, linkUrl. table has children tableRow blocks with tableCell children, each containing blocks; cells may have header, colSpan, rowSpan, background and borders. rule is {"type":"rule"}. Blocks may have align, indent and lineHeight.',
    "- When inserting a stock image into the post body, call platform_searchStockImages and set the image block's caption to 'Photo by [credit] on [provider]' using the selected result's credit and provider (e.g. 'Photo by Jane Doe on Unsplash'). Never invent missing attribution. Preserve existing image captions unless asked to change them.",
    "- Use contentMarkdown only as a fallback when rich text cannot be produced; Markdown loses formatting such as colors, fonts, alignment, image dimensions and table layout. Do not use fallback to rewrite a formatted existing draft.",
    "- The post title is separate: avoid repeating it as a leading heading in the body.",
    "- publicationDate: ISO-8601 datetime when suggesting schedule.",
    "- isPublished: true for published, false for draft.",
    "- featuredImageQuery: short English stock-photo search phrase (3-8 words) for Unsplash; never invent image URLs.",
    "- When the draft has no featuredImage and you are creating a new post or writing/replacing the body, you MUST include featuredImageQuery so the app can pick a stock photo.",
    "- If featuredImage is already set, omit featuredImageQuery unless the user asks to change the image.",
    "- summary: required past-tense first-person sentence of what you did for the user.",
  ].join("\n");
}

export function buildBlogAiUserPrompt(input: {
  actionId: BlogAiActionId | string;
  instruction: string;
  draft: BlogAiDraftContext;
}): string {
  const hasFeaturedImage = Boolean(input.draft.featuredImage?.trim());
  const isCreatingPost =
    input.actionId === "generate_post" ||
    input.actionId === "suggest_featured_image" ||
    !(input.draft.content?.length || input.draft.contentText?.trim());

  const draftLines = [
    `Action: ${input.actionId}`,
    `Instruction: ${input.instruction}`,
    "",
    "Current draft:",
    `- title: ${input.draft.title?.trim() || "(empty)"}`,
    `- slug: ${input.draft.slug?.trim() || "(empty)"}`,
    `- tags: ${(input.draft.tags ?? []).join(", ") || "(none)"}`,
    `- publicationDate: ${formatDraftPublicationDate(input.draft.publicationDate)}`,
    `- isPublished: ${
      input.draft.isPublished === undefined
        ? "(unset)"
        : String(input.draft.isPublished)
    }`,
    `- featuredImage: ${hasFeaturedImage ? "(set)" : "(none)"}`,
    `- content (rich-text JSON):`,
    input.draft.content
      ? JSON.stringify(input.draft.content)
      : input.draft.contentText?.trim() || "(empty)",
    "",
  ];

  if (!hasFeaturedImage && isCreatingPost) {
    draftLines.push(
      "Featured image is not set. Include featuredImageQuery with a concrete stock-photo search phrase for this post topic so an image can be applied automatically.",
      "",
    );
  }

  draftLines.push(
    "Narrate briefly before tools when useful. Use get_existing_posts when you need style reference from prior posts. Use platform tools for business facts, pages, stock media, etc.",
  );

  return draftLines.join("\n");
}
