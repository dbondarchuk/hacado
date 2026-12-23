import { markdownToBodyText } from "@hacado/rte-inline/markdown";

/** Normalize AI-authored Markdown; structured values must use the current schema. */
export function normalizePageTextValue(value: unknown) {
  return typeof value === "string" ? markdownToBodyText(value) : value;
}
