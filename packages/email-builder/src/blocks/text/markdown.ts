import {
  safeImageUrl,
  safeLinkUrl,
  type BodyBlock,
  type BodyInline,
  type RichTextValue,
} from "@hacado/rte-inline/body-value";
import { markdownToBodyText } from "@hacado/rte-inline/markdown";
import type { Element, ElementContent, Root, RootContent } from "hast";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

const parser = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw);

const ignored = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "template",
  "noscript",
]);

type InlinePart = BodyInline | { image: BodyBlock };
type Context = {
  marks?: BodyInline["marks"];
  url?: string;
  title?: string;
  newTab?: boolean;
};

// remark-rehype percent-encodes braces in URLs; keep template tags editable.
function restoreMustacheUrl(value: string): string {
  return value.replace(/%7b%7b.*?%7d%7d/gi, (tag) => {
    try {
      return decodeURIComponent(tag);
    } catch {
      return tag;
    }
  });
}

function textContent(nodes: readonly (RootContent | ElementContent)[]): string {
  return nodes
    .map((node) =>
      node.type === "text"
        ? node.value
        : node.type === "element" && !ignored.has(node.tagName)
          ? textContent(node.children)
          : "",
    )
    .join("");
}

function styleMarks(value: unknown): BodyInline["marks"] {
  if (typeof value !== "string") return {};

  const css = Object.fromEntries(
    value.split(";").map((part) => {
      const index = part.indexOf(":");
      return index < 0
        ? ["", ""]
        : [
            part.slice(0, index).trim().toLowerCase(),
            part.slice(index + 1).trim(),
          ];
    }),
  );

  const marks: BodyInline["marks"] = {};
  if (css.color) marks.color = css.color;
  if (css["background-color"]) marks.backgroundColor = css["background-color"];
  if (css["font-family"]) marks.fontFamily = css["font-family"];
  if (css["font-size"]) marks.fontSize = css["font-size"];
  if (css["font-weight"]) {
    marks.fontWeight = css["font-weight"];
    if (/^(bold|[6-9]00)$/i.test(css["font-weight"])) marks.bold = true;
  }

  if (css["font-style"] === "italic") marks.italic = true;
  if (css["text-decoration"]?.includes("underline")) marks.underline = true;
  if (css["text-decoration"]?.includes("line-through")) {
    marks.strikethrough = true;
  }

  return marks;
}

function inline(
  nodes: readonly (RootContent | ElementContent)[],
  context: Context = {},
): InlinePart[] {
  return nodes.flatMap((node): InlinePart[] => {
    if (node.type === "text") {
      return node.value ? [{ text: node.value, ...context }] : [];
    }

    if (node.type !== "element" || ignored.has(node.tagName)) return [];

    const { tagName, properties, children } = node;
    if (tagName === "br") return [{ text: "\n", break: true }];

    if (tagName === "img") {
      const src =
        typeof properties.src === "string"
          ? restoreMustacheUrl(properties.src)
          : "";

      if (!safeImageUrl(src)) {
        return typeof properties.alt === "string"
          ? [{ text: properties.alt, ...context }]
          : [];
      }

      return [
        {
          image: {
            type: "image",
            src,
            ...(typeof properties.alt === "string"
              ? { alt: properties.alt }
              : {}),
            ...(typeof properties.title === "string"
              ? { title: properties.title }
              : {}),
            ...(context.url ? { linkUrl: context.url } : {}),
            ...(context.title ? { linkTitle: context.title } : {}),
            ...(context.newTab ? { linkNewTab: true } : {}),
          },
        },
      ];
    }

    const marks = { ...context.marks, ...styleMarks(properties.style) };
    if (tagName === "strong" || tagName === "b") marks.bold = true;
    if (tagName === "em" || tagName === "i") marks.italic = true;
    if (tagName === "u") marks.underline = true;
    if (["s", "strike", "del"].includes(tagName)) marks.strikethrough = true;
    if (tagName === "code") marks.code = true;
    if (tagName === "sup") marks.superscript = true;
    if (tagName === "sub") marks.subscript = true;
    if (tagName === "font") {
      if (typeof properties.color === "string") marks.color = properties.color;
      if (typeof properties.face === "string") {
        marks.fontFamily = properties.face;
      }
    }

    const rawHref =
      typeof properties.href === "string"
        ? restoreMustacheUrl(properties.href)
        : "";

    const href = tagName === "a" && safeLinkUrl(rawHref) ? rawHref : undefined;
    return inline(children, {
      ...context,
      ...(Object.keys(marks).length ? { marks } : {}),
      ...(href
        ? {
            url: href,
            ...(typeof properties.title === "string"
              ? { title: properties.title }
              : {}),
            ...(properties.target === "_blank" ? { newTab: true } : {}),
          }
        : {}),
    });
  });
}

function paragraph(
  nodes: readonly (RootContent | ElementContent)[],
  level?: number,
  properties?: Element["properties"],
): BodyBlock[] {
  const result: BodyBlock[] = [];
  let content: BodyInline[] = [];
  const css = typeof properties?.style === "string" ? properties.style : "";
  const align =
    typeof properties?.align === "string"
      ? properties.align
      : /(?:^|;)\s*text-align\s*:\s*([^;]+)/i.exec(css)?.[1]?.trim();

  const lineHeight = /(?:^|;)\s*line-height\s*:\s*([^;]+)/i
    .exec(css)?.[1]
    ?.trim();

  const blockStyle = {
    ...(align ? { align } : {}),
    ...(lineHeight ? { lineHeight } : {}),
  };

  const marks = styleMarks(properties?.style);
  const flush = () => {
    if (content.length) {
      result.push({
        type: level ? "heading" : "paragraph",
        ...(level ? { level } : {}),
        ...blockStyle,
        content,
      });

      content = [];
    }
  };

  for (const part of inline(
    nodes,
    Object.keys(marks ?? {}).length ? { marks } : {},
  )) {
    if ("image" in part) {
      flush();
      result.push(part.image);
    } else content.push(part);
  }

  flush();
  return result.length
    ? result
    : [
        {
          type: level ? "heading" : "paragraph",
          ...(level ? { level } : {}),
          ...blockStyle,
          content: [{ text: "" }],
        },
      ];
}

function blocks(nodes: readonly (RootContent | ElementContent)[]): BodyBlock[] {
  return nodes.flatMap((node): BodyBlock[] => {
    if (node.type === "text") return node.value.trim() ? paragraph([node]) : [];
    if (node.type !== "element" || ignored.has(node.tagName)) return [];

    const { tagName, children, properties } = node;
    if (tagName === "p") return paragraph(children, undefined, properties);
    if (/^h[1-6]$/.test(tagName)) {
      return paragraph(children, Number(tagName[1]), properties);
    }

    if (tagName === "blockquote") {
      return [{ type: "quote", children: blocks(children) }];
    }

    if (tagName === "ul" || tagName === "ol") {
      return [
        {
          type: "list",
          ordered: tagName === "ol",
          ...(typeof properties.start === "number"
            ? { start: properties.start }
            : {}),
          children: blocks(children),
        },
      ];
    }

    if (tagName === "li") {
      const nested = children.filter(
        (child) =>
          child.type === "element" &&
          (child.tagName === "ul" || child.tagName === "ol"),
      );

      const rest = children.filter((child) => !nested.includes(child));
      const hasBlock = rest.some(
        (child) =>
          child.type === "element" &&
          ["p", "blockquote", "pre", "table"].includes(child.tagName),
      );

      return [
        {
          type: "listItem",
          children: [
            ...(hasBlock ? blocks(rest) : paragraph(rest)),
            ...blocks(nested),
          ],
        },
      ];
    }

    if (tagName === "pre") {
      const code = children.find(
        (child): child is Element =>
          child.type === "element" && child.tagName === "code",
      );

      const classes = code?.properties.className;
      const language = Array.isArray(classes)
        ? classes
            .map(String)
            .find((name) => name.startsWith("language-"))
            ?.slice(9)
        : undefined;

      return [
        {
          type: "code",
          ...(language ? { language } : {}),
          content: [
            {
              text: textContent(code?.children ?? children).replace(/\n$/, ""),
            },
          ],
        },
      ];
    }

    if (tagName === "hr") return [{ type: "rule" }];
    if (tagName === "table") {
      return [{ type: "table", children: blocks(children) }];
    }

    if (["thead", "tbody", "tfoot"].includes(tagName)) return blocks(children);
    if (tagName === "tr") {
      return [{ type: "tableRow", children: blocks(children) }];
    }

    if (tagName === "td" || tagName === "th") {
      return [
        {
          type: "tableCell",
          ...(tagName === "th" ? { header: true } : {}),
          ...(typeof properties.colSpan === "number"
            ? { colSpan: properties.colSpan }
            : {}),
          ...(typeof properties.rowSpan === "number"
            ? { rowSpan: properties.rowSpan }
            : {}),
          children: paragraph(children),
        },
      ];
    }

    if (tagName === "img") {
      return inline([node]).flatMap((part) =>
        "image" in part
          ? [part.image]
          : [{ type: "paragraph", content: [part] }],
      );
    }

    const blockChildren = children.some(
      (child) =>
        child.type === "element" &&
        [
          "p",
          "div",
          "ul",
          "ol",
          "blockquote",
          "pre",
          "table",
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6",
        ].includes(child.tagName),
    );

    return blockChildren ? blocks(children) : paragraph(children);
  });
}

/** Parse Markdown while preserving supported embedded HTML from existing email templates. */
export function emailMarkdownToRichText(value: string): RichTextValue {
  if (!/<\/?[a-z][^>]*>/i.test(value)) return markdownToBodyText(value);

  const tree = parser.runSync(parser.parse(value)) as Root;
  const result = blocks(tree.children);
  return result.length
    ? result
    : [{ type: "paragraph", content: [{ text: "" }] }];
}
