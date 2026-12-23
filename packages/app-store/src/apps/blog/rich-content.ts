import type { RichTextValue } from "@hacado/rte/body-value";
import { markdownToBodyText } from "@hacado/rte/markdown";

/** Accept current blog content or Markdown from AI proposals. */
export function normalizeBlogContent(value: unknown): RichTextValue {
  if (value == null) return [];

  return typeof value === "string"
    ? markdownToBodyText(value)
    : (value as RichTextValue);
}
