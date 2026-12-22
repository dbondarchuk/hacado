import type {
  Blockquote,
  Definition,
  ListItem,
  PhrasingContent,
  Root,
  RootContent,
  TableCell,
  TableRow,
} from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import type { BodyBlock, BodyInline, RichTextValue } from "./body-text";
import {
  isBodyTextValue,
  safeImageUrl,
  safeLinkUrl,
  toBodyTextValue,
} from "./body-text";

const markdown = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkStringify, {
    bullet: "-",
    fences: true,
    listItemIndent: "one",
  });

type InlinePart = BodyInline | { image: BodyBlock };
type InlineContext = {
  marks?: BodyInline["marks"];
  url?: string;
  title?: string;
};

function textParts(text: string, context: InlineContext): InlinePart[] {
  return text
    .split("\n")
    .flatMap((part, index) => [
      ...(index ? [{ text: "\n", break: true as const }] : []),
      ...(part ? [{ text: part, ...context }] : []),
    ]);
}

function inlineParts(
  nodes: PhrasingContent[],
  definitions: Map<string, Definition>,
  context: InlineContext = {},
): InlinePart[] {
  return nodes.flatMap((node): InlinePart[] => {
    switch (node.type) {
      case "text":
        return textParts(node.value, context);
      case "break":
        return [{ text: "\n", break: true }];
      case "inlineCode":
        return [
          {
            text: node.value,
            ...context,
            marks: { ...context.marks, code: true },
          },
        ];
      case "strong":
      case "emphasis":
      case "delete": {
        const mark =
          node.type === "strong"
            ? "bold"
            : node.type === "emphasis"
              ? "italic"
              : "strikethrough";

        return inlineParts(node.children, definitions, {
          ...context,
          marks: { ...context.marks, [mark]: true },
        });
      }
      case "link":
        return inlineParts(
          node.children,
          definitions,
          safeLinkUrl(node.url)
            ? {
                ...context,
                url: node.url,
                ...(node.title ? { title: node.title } : {}),
              }
            : context,
        );
      case "linkReference": {
        const definition = definitions.get(node.identifier.toLowerCase());
        return inlineParts(
          node.children,
          definitions,
          definition && safeLinkUrl(definition.url)
            ? {
                ...context,
                url: definition.url,
                ...(definition.title ? { title: definition.title } : {}),
              }
            : context,
        );
      }
      case "image":
      case "imageReference": {
        const definition =
          node.type === "imageReference"
            ? definitions.get(node.identifier.toLowerCase())
            : undefined;

        const src = node.type === "image" ? node.url : definition?.url;
        const title = node.type === "image" ? node.title : definition?.title;
        if (!src || !safeImageUrl(src)) {
          return textParts(node.alt ?? "", context);
        }

        return [
          {
            image: {
              type: "image",
              src,
              ...(node.alt ? { alt: node.alt } : {}),
              ...(title ? { title } : {}),
              ...(context.url ? { linkUrl: context.url } : {}),
              ...(context.title ? { linkTitle: context.title } : {}),
            },
          },
        ];
      }
      case "html":
        return /^<br\s*\/?\s*>$/i.test(node.value)
          ? [{ text: "\n", break: true }]
          : textParts(node.value.replace(/<[^>]*>/g, ""), context);
      case "footnoteReference":
        return textParts(`[^${node.identifier}]`, context);
      default:
        return [];
    }
  });
}

function phrasingBlocks(
  nodes: PhrasingContent[],
  definitions: Map<string, Definition>,
  level?: number,
): BodyBlock[] {
  const blocks: BodyBlock[] = [];
  let content: BodyInline[] = [];
  const flush = () => {
    if (!content.length) return;

    blocks.push({
      type: level ? "heading" : "paragraph",
      ...(level ? { level } : {}),
      content,
    });

    content = [];
  };

  for (const part of inlineParts(nodes, definitions)) {
    if ("image" in part) {
      flush();
      blocks.push(part.image);
    } else content.push(part);
  }

  flush();
  return blocks.length
    ? blocks
    : [
        {
          type: level ? "heading" : "paragraph",
          ...(level ? { level } : {}),
          content: [{ text: "" }],
        },
      ];
}

/** Detect Markdown structure without treating ordinary text as formatted input. */
export function containsMarkdownSyntax(value: string): boolean {
  const tree = markdown.parse(value);
  const visit = (node: {
    type: string;
    value?: string;
    children?: readonly unknown[];
  }): boolean => {
    if (node.type === "html") return /^<br\s*\/?\s*>$/i.test(node.value ?? "");
    if (
      node.type !== "root" &&
      node.type !== "paragraph" &&
      node.type !== "text"
    ) {
      return true;
    }

    return (
      node.children?.some((child) =>
        visit(
          child as {
            type: string;
            value?: string;
            children?: readonly unknown[];
          },
        ),
      ) ?? false
    );
  };

  if (visit(tree)) return true;

  for (let index = 0; index < value.length - 1; index++) {
    if (value[index] !== "\\") continue;

    const code = value.charCodeAt(index + 1);
    if (
      (code >= 33 && code <= 47) ||
      (code >= 58 && code <= 64) ||
      (code >= 91 && code <= 96) ||
      (code >= 123 && code <= 126)
    ) {
      return true;
    }
  }

  return false;
}

/** Parse CommonMark and GFM into the editable body format. */
export function markdownToBodyText(value: string): RichTextValue {
  const tree = markdown.parse(value);
  const definitions = new Map<string, Definition>();
  const collectDefinitions = (nodes: readonly RootContent[]) => {
    for (const item of nodes) {
      if (item.type === "definition") {
        definitions.set(item.identifier.toLowerCase(), item);
      }

      if ("children" in item) {
        collectDefinitions(item.children as RootContent[]);
      }
    }
  };

  collectDefinitions(tree.children);

  const convert = (nodes: RootContent[]): BodyBlock[] =>
    nodes.flatMap((node): BodyBlock[] => {
      switch (node.type) {
        case "paragraph":
          return phrasingBlocks(node.children, definitions);
        case "heading":
          return phrasingBlocks(node.children, definitions, node.depth);
        case "blockquote":
          return [{ type: "quote", children: convert(node.children) }];
        case "list":
          return [
            {
              type: "list",
              ordered: node.ordered ?? false,
              ...(node.ordered &&
              typeof node.start === "number" &&
              node.start !== 1
                ? { start: node.start }
                : {}),
              children: node.children.map((item) => ({
                type: "listItem",
                children: convert(item.children),
                ...(typeof item.checked === "boolean"
                  ? { checked: item.checked }
                  : {}),
              })),
            },
          ];
        case "code":
          return [
            {
              type: "code",
              ...(node.lang ? { language: node.lang } : {}),
              ...(node.meta ? { codeMeta: node.meta } : {}),
              content: [{ text: node.value }],
            },
          ];
        case "thematicBreak":
          return [{ type: "rule" }];
        case "table":
          return [
            {
              type: "table",
              children: node.children.map((row, rowIndex) => ({
                type: "tableRow",
                children: row.children.map((cell, column) => ({
                  type: "tableCell",
                  ...(rowIndex === 0 ? { header: true } : {}),
                  ...(node.align?.[column]
                    ? { align: node.align[column] as string }
                    : {}),
                  children: phrasingBlocks(cell.children, definitions),
                })),
              })),
            },
          ];
        case "html": {
          const text = node.value.replace(/<[^>]*>/g, "").trim();
          return text ? [{ type: "paragraph", content: [{ text }] }] : [];
        }
        case "definition":
          return [];
        case "footnoteDefinition":
          return convert(node.children);
        default:
          return [];
      }
    });

  const result = convert(tree.children);
  return result.length
    ? result
    : [{ type: "paragraph", content: [{ text: "" }] }];
}

/** Convert text, including legacy Plate values, to rich-text blocks. */
export function normalizeRichTextValue(value: unknown) {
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

function inlines(content: BodyInline[] = [], table = false): PhrasingContent[] {
  const result = content.flatMap((leaf): PhrasingContent[] => {
    if (leaf.break) {
      return table ? [{ type: "text", value: " " }] : [{ type: "break" }];
    }

    if (!leaf.text) return [];

    const chunks = table
      ? [leaf.text.replace(/\s*\n\s*/g, " ")]
      : leaf.text.split("\n");

    return chunks.flatMap((text, index): PhrasingContent[] => {
      const lineBreak: PhrasingContent[] = index ? [{ type: "break" }] : [];
      if (!text) return lineBreak;

      const emphasis =
        !leaf.marks?.code &&
        (leaf.marks?.bold || leaf.marks?.italic || leaf.marks?.strikethrough);

      const leading = emphasis ? (text.match(/^\s+/)?.[0] ?? "") : "";
      const remaining = text.slice(leading.length);
      const trailing = emphasis ? (remaining.match(/\s+$/)?.[0] ?? "") : "";
      const inner = trailing ? remaining.slice(0, -trailing.length) : remaining;
      if (!inner) return [...lineBreak, { type: "text", value: text }];

      let node: PhrasingContent = leaf.marks?.code
        ? { type: "inlineCode", value: inner }
        : { type: "text", value: inner };

      if (leaf.marks?.bold) node = { type: "strong", children: [node] };
      if (leaf.marks?.italic) node = { type: "emphasis", children: [node] };
      if (leaf.marks?.strikethrough) {
        node = { type: "delete", children: [node] };
      }

      if (leaf.url && safeLinkUrl(leaf.url)) {
        node = {
          type: "link",
          url: leaf.url,
          ...(leaf.title ? { title: leaf.title } : {}),
          children: [node],
        };
      }

      return [
        ...lineBreak,
        ...(leading ? [{ type: "text" as const, value: leading }] : []),
        node,
        ...(trailing ? [{ type: "text" as const, value: trailing }] : []),
      ];
    });
  });

  // A terminal Markdown hard break has no following line and otherwise
  // serializes as a visible trailing backslash.
  while (result.at(-1)?.type === "break") result.pop();
  return result;
}

function imageInline(block: BodyBlock): PhrasingContent {
  const image: PhrasingContent = {
    type: "image",
    url: block.src!,
    alt: block.alt ?? "",
    ...(block.title ? { title: block.title } : {}),
  };

  return block.linkUrl && safeLinkUrl(block.linkUrl)
    ? {
        type: "link",
        url: block.linkUrl,
        ...(block.linkTitle ? { title: block.linkTitle } : {}),
        children: [image],
      }
    : image;
}

function cellContent(blocks: BodyBlock[]): PhrasingContent[] {
  return blocks.flatMap((block, index): PhrasingContent[] => {
    const prefix: PhrasingContent[] = index
      ? [{ type: "text", value: " " }]
      : [];

    if (block.type === "image") {
      if (block.src && safeImageUrl(block.src)) {
        return [...prefix, imageInline(block)];
      }

      return block.alt ? [...prefix, { type: "text", value: block.alt }] : [];
    }

    if (block.content) return [...prefix, ...inlines(block.content, true)];

    return [...prefix, ...cellContent(block.children ?? [])];
  });
}

function tableNode(table: BodyBlock): RootContent {
  const grid: (TableCell | undefined)[][] = [];
  const rows = table.children ?? [];
  rows.forEach((row, y) => {
    grid[y] ??= [];
    let x = 0;
    for (const cell of row.children ?? []) {
      while (grid[y][x]) x++;
      grid[y][x] = {
        type: "tableCell",
        children: cellContent(cell.children ?? []),
      };

      for (let dy = 0; dy < (cell.rowSpan ?? 1); dy++) {
        grid[y + dy] ??= [];
        for (let dx = 0; dx < (cell.colSpan ?? 1); dx++) {
          if (dy || dx) {
            grid[y + dy][x + dx] = { type: "tableCell", children: [] };
          }
        }
      }

      x += cell.colSpan ?? 1;
    }
  });

  const width = Math.max(1, ...grid.map((row) => row.length));
  const output: TableRow[] = grid.map((row) => ({
    type: "tableRow",
    children: Array.from(
      { length: width },
      (_, index) => row[index] ?? { type: "tableCell", children: [] },
    ),
  }));

  if (!(rows[0]?.children ?? []).some((cell) => cell.header)) {
    output.unshift({
      type: "tableRow",
      children: Array.from({ length: width }, () => ({
        type: "tableCell",
        children: [],
      })),
    });
  }

  if (!output.length) {
    output.push({
      type: "tableRow",
      children: [{ type: "tableCell", children: [] }],
    });
  }

  const align = Array.from({ length: width }, (_, i) => {
    const value = rows[0]?.children?.[i]?.align;
    return value === "left" || value === "center" || value === "right"
      ? value
      : null;
  });

  return { type: "table", align, children: output };
}

/** Serialize an editor value or legacy Plate value to CommonMark/GFM.
 * Formatting that has no Markdown equivalent is omitted; content is retained where possible. */
export function bodyTextToMarkdown(value: unknown): string {
  const convert = (blocks: BodyBlock[]): RootContent[] =>
    blocks.flatMap((block): RootContent[] => {
      switch (block.type) {
        case "paragraph":
          return [{ type: "paragraph", children: inlines(block.content) }];
        case "heading":
          return [
            {
              type: "heading",
              depth: Math.min(6, Math.max(1, block.level ?? 2)) as
                | 1
                | 2
                | 3
                | 4
                | 5
                | 6,
              children: inlines(block.content),
            },
          ];
        case "quote":
          return [
            {
              type: "blockquote",
              children: convert(
                block.children ?? [
                  { type: "paragraph", content: block.content },
                ],
              ) as Blockquote["children"],
            },
          ];
        case "list":
          return [
            {
              type: "list",
              ordered: !!block.ordered,
              ...(block.ordered && block.start !== undefined
                ? { start: block.start }
                : {}),
              spread: false,
              children: (block.children ?? []).map((item) => ({
                type: "listItem",
                spread: false,
                ...(typeof item.checked === "boolean"
                  ? { checked: item.checked }
                  : {}),
                children: convert(item.children ?? []) as ListItem["children"],
              })),
            },
          ];
        case "listItem":
          return convert(block.children ?? []);
        case "code":
          return [
            {
              type: "code",
              ...(block.language || block.codeMeta
                ? { lang: block.language || "text" }
                : {}),
              ...(block.codeMeta ? { meta: block.codeMeta } : {}),
              value: (block.content ?? []).map((leaf) => leaf.text).join(""),
            },
          ];
        case "image":
          return block.src && safeImageUrl(block.src)
            ? [
                {
                  type: "paragraph",
                  children: [imageInline(block)],
                },
                ...(block.caption
                  ? [
                      {
                        type: "paragraph" as const,
                        children: [
                          { type: "text" as const, value: block.caption },
                        ],
                      },
                    ]
                  : []),
              ]
            : block.alt || block.caption
              ? [
                  {
                    type: "paragraph",
                    children: [
                      {
                        type: "text",
                        value: [block.alt, block.caption]
                          .filter(Boolean)
                          .join(" "),
                      },
                    ],
                  },
                ]
              : [];
        case "table":
          return [tableNode(block)];
        case "rule":
          return [{ type: "thematicBreak" }];
        case "toggle":
          return convert(block.children ?? []);
        case "equation":
          return [{ type: "paragraph", children: inlines(block.content) }];
        default:
          return [];
      }
    });

  const blocks = toBodyTextValue(value);
  if (
    blocks.every(
      (block) =>
        block.type === "paragraph" &&
        !(block.content ?? []).some((leaf) => leaf.text || leaf.break),
    )
  ) {
    return "";
  }

  const tree: Root = { type: "root", children: convert(blocks) };
  return markdown.stringify(tree).replace(/\n$/, "");
}
