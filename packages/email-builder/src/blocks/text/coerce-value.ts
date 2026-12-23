import type { RichTextValue } from "@hacado/rte-inline/body-value";
import { normalizeRichTextValue } from "@hacado/rte-inline/markdown";
import { emailMarkdownToRichText } from "./markdown";

/**
 * Convert Markdown or current rich-text values into the editor format.
 */
export function coerceEmailTextValue(value: unknown): RichTextValue {
  return typeof value === "string"
    ? emailMarkdownToRichText(value)
    : normalizeRichTextValue(value);
}
