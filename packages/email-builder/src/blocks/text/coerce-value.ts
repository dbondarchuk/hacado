import type { RichTextValue } from "@hacado/rte-inline/body-value";
import { normalizeRichTextValue } from "@hacado/rte-inline/markdown";
import { emailMarkdownToRichText } from "./markdown";

/**
 * Convert existing Plate values or Markdown into the editor's rich-text format.
 */
export function coerceEmailTextValue(value: unknown): RichTextValue {
  return typeof value === "string"
    ? emailMarkdownToRichText(value)
    : normalizeRichTextValue(value);
}
