import type { TextMark } from "./rich-text-types";

export type BodyInline = {
  text: string;
  kind?: "date" | "equation";
  marks?: Omit<
    TextMark,
    "fontSize" | "fontWeight" | "letterSpacing" | "textTransform"
  > & {
    code?: boolean;
    fontSize?: number | string;
    fontWeight?: number | string;
    letterSpacing?: string;
    textTransform?: string;
  };
  url?: string;
  title?: string;
  newTab?: boolean;
  break?: true;
};

export type BodyBlock = {
  type:
    | "paragraph"
    | "heading"
    | "quote"
    | "list"
    | "listItem"
    | "code"
    | "image"
    | "table"
    | "tableRow"
    | "tableCell"
    | "rule"
    | "toggle"
    | "equation";
  colSizes?: number[];
  marginLeft?: number;
  colSpan?: number;
  rowSpan?: number;
  header?: boolean;
  background?: string;
  borders?: Record<string, unknown>;
  size?: number;
  listStyleType?: string;
  language?: string;
  codeMeta?: string;
  src?: string;
  alt?: string;
  linkUrl?: string;
  linkTitle?: string;
  linkNewTab?: boolean;
  caption?: string;
  title?: string;
  checked?: boolean;
  width?: number | string;
  content?: BodyInline[];
  level?: number;
  ordered?: boolean;
  start?: number;
  children?: BodyBlock[];
  align?: string;
  indent?: number;
  lineHeight?: string | number;
};

export type RichTextValue = BodyBlock[];

const empty = (): RichTextValue => [
  { type: "paragraph", content: [{ text: "" }] },
];

function safeRelativeOrHttpUrl(value: string): boolean {
  const url = value.trim();
  if (!url || /[\u0000-\u0020\u007f\\]/.test(url) || url.startsWith("//")) {
    return false;
  }

  if (/^https?:\/\//i.test(url)) return true;

  return !/^[a-z][a-z0-9+.-]*:/i.test(url);
}

export function safeImageUrl(value: string): boolean {
  return safeRelativeOrHttpUrl(value);
}

export function safeLinkUrl(value: string): boolean {
  const url = value.trim();
  if (/^(mailto:|tel:)/i.test(url)) return !/[\u0000-\u0020\u007f]/.test(url);

  return safeRelativeOrHttpUrl(url);
}

/** Check the current block structure while leaving style sanitization to the renderer. */
export function isBodyTextValue(value: unknown): value is RichTextValue {
  const types = new Set([
    "paragraph",
    "heading",
    "quote",
    "list",
    "listItem",
    "code",
    "image",
    "table",
    "tableRow",
    "tableCell",
    "rule",
    "toggle",
    "equation",
  ]);

  const isBlock = (item: unknown): boolean => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;

    const block = item as Record<string, unknown>;
    return (
      typeof block.type === "string" &&
      types.has(block.type) &&
      (block.content === undefined ||
        (Array.isArray(block.content) &&
          block.content.every(
            (leaf: unknown) =>
              !!leaf &&
              typeof leaf === "object" &&
              typeof (leaf as { text?: unknown }).text === "string",
          ))) &&
      (block.children === undefined ||
        (Array.isArray(block.children) && block.children.every(isBlock)))
    );
  };

  return Array.isArray(value) && value.every(isBlock);
}

/** Accept current body values and plain text, without converting legacy nodes. */
export function toBodyTextValue(value: unknown): RichTextValue {
  if (isBodyTextValue(value)) return value.length ? value : empty();
  if (typeof value === "string") {
    return value
      .split(/\n\n+/)
      .map((text) => ({ type: "paragraph", content: [{ text }] }));
  }

  return empty();
}

export function bodyTextToString(value: unknown): string {
  if (!value) return "";

  return toBodyTextValue(value)
    .map(function walk(block): string {
      if (block.type === "tableRow") {
        return (block.children ?? []).map(walk).join("\t");
      }

      return [
        ...(block.type === "image" && block.caption ? [block.caption] : []),
        ...(block.content?.map((inline) => inline.text) ?? []),
        ...(block.children?.map(walk) ?? []),
      ].join(block.content ? "" : "\n");
    })
    .join("\n");
}
