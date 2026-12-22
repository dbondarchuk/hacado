import {
  isBodyTextValue,
  toBodyTextValue,
} from "@hacado/rte-inline/body-value";
import {
  containsMarkdownSyntax,
  markdownToBodyText,
} from "@hacado/rte-inline/markdown";

/** Convert AI-authored page text, including legacy Plate values, to body blocks. */
export function normalizePageTextValue(value: unknown) {
  if (typeof value === "string") return markdownToBodyText(value);
  if (!Array.isArray(value) || isBodyTextValue(value)) {
    return toBodyTextValue(value);
  }

  // Models sometimes wrap Markdown in an otherwise unformatted Plate paragraph.
  // Preserve other legacy nodes together so lists and rich formatting convert normally.
  const result: ReturnType<typeof toBodyTextValue> = [];
  let legacy: unknown[] = [];
  const flush = () => {
    if (legacy.length) result.push(...toBodyTextValue(legacy));
    legacy = [];
  };

  for (const item of value) {
    const node =
      item && typeof item === "object"
        ? (item as Record<string, unknown>)
        : null;

    const children = node?.children;
    const leaf =
      Array.isArray(children) && children.length === 1 ? children[0] : null;

    const text =
      leaf &&
      typeof leaf === "object" &&
      Object.keys(leaf).length === 1 &&
      typeof leaf.text === "string"
        ? leaf.text
        : null;

    if (
      (node?.type === "p" || node?.type === "paragraph") &&
      text &&
      containsMarkdownSyntax(text)
    ) {
      flush();
      result.push(...markdownToBodyText(text));
    } else legacy.push(item);
  }

  flush();
  return result;
}

/** Present legacy page text in the same format as the editor without mutating the document. */
export function pageTextViewForAi<T>(value: T): T {
  if (Array.isArray(value)) return value.map(pageTextViewForAi) as T;
  if (!value || typeof value !== "object") return value;

  const source = value as Record<string, unknown>;
  const result = Object.fromEntries(
    Object.entries(source).map(([key, child]) => [
      key,
      pageTextViewForAi(child),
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
  if (props.value != null) props.value = toBodyTextValue(props.value);
  return result as T;
}
