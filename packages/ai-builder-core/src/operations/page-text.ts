import { toBodyTextValue } from "@hacado/rte-inline/body-value";
import { normalizeRichTextValue } from "@hacado/rte-inline/markdown";

/** Normalize AI-authored text and legacy Plate nodes. */
export const normalizePageTextValue = normalizeRichTextValue;

/** Present legacy text in the same format as the editor without mutating the document. */
export function pageTextViewForAi<T>(value: T, normalizeMarkdown = false): T {
  if (Array.isArray(value)) {
    return value.map((child) =>
      pageTextViewForAi(child, normalizeMarkdown),
    ) as T;
  }

  if (!value || typeof value !== "object") return value;

  const source = value as Record<string, unknown>;
  const result = Object.fromEntries(
    Object.entries(source).map(([key, child]) => [
      key,
      pageTextViewForAi(child, normalizeMarkdown),
    ]),
  );

  if (
    source.type !== "Text" ||
    !result.data ||
    typeof result.data !== "object"
  ) {
    return result as T;
  }

  const data = result.data as Record<string, unknown>;
  if (
    !data.props ||
    typeof data.props !== "object" ||
    Array.isArray(data.props)
  ) {
    return result as T;
  }

  const props = data.props as Record<string, unknown>;
  if (props.value != null) {
    props.value = normalizeMarkdown
      ? normalizeRichTextValue(props.value)
      : toBodyTextValue(props.value);
  }

  return result as T;
}
