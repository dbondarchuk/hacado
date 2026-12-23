type TextMark = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  code?: boolean;
  strikethrough?: boolean;
  superscript?: boolean;
  subscript?: boolean;
  color?: string;
  backgroundColor?: string;
  fontSize?: number | "inherit";
  fontFamily?: string | "inherit";
  fontWeight?: number | "inherit";
  letterSpacing?: "tight" | "normal" | "wide" | "inherit";
  textTransform?: "uppercase" | "lowercase" | "capitalize" | "none" | "inherit";
  lineHeight?: number | "inherit";
};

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

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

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

function leaves(
  value: unknown,
  url?: string,
  newTab = false,
  title?: string,
): BodyInline[] {
  if (value === null || value === undefined) return [];

  const node = record(value);
  if (Array.isArray(value)) {
    return value.flatMap((child) => leaves(child, url, newTab, title));
  }

  if (typeof node.text === "string") {
    const marks: BodyInline["marks"] = {};
    for (const key of [
      "bold",
      "italic",
      "underline",
      "strikethrough",
      "superscript",
      "subscript",
      "code",
    ] as const) {
      if (node[key] === true) marks[key] = true;
    }

    for (const key of [
      "color",
      "backgroundColor",
      "fontFamily",
      "letterSpacing",
      "textTransform",
    ] as const) {
      if (typeof node[key] === "string") marks[key] = node[key] as string;
    }

    if (
      typeof node.fontSize === "number" ||
      typeof node.fontSize === "string"
    ) {
      marks.fontSize = node.fontSize;
    }

    if (
      typeof node.fontWeight === "number" ||
      typeof node.fontWeight === "string"
    ) {
      marks.fontWeight = node.fontWeight;
    }

    if (typeof node.highlight === "string") {
      marks.backgroundColor = node.highlight;
    }

    if (typeof node.lineHeight === "number") {
      marks.lineHeight = node.lineHeight;
    }

    return [
      {
        text: node.text,
        ...(Object.keys(marks).length ? { marks } : {}),
        ...(url ? { url } : {}),
        ...(url && newTab ? { newTab: true } : {}),
        ...(url && title ? { title } : {}),
      },
    ];
  }

  if (node.type === "a" || node.type === "link") {
    return leaves(
      node.children,
      typeof node.url === "string" ? node.url : undefined,
      node.target === "_blank" || node.newTab === true,
      typeof node.title === "string" ? node.title : undefined,
    );
  }

  if (node.type === "break") return [{ text: "\n", break: true }];
  if (node.type === "date" && typeof node.date === "string") {
    return [{ text: node.date, kind: "date" }];
  }

  if (node.type === "inline_equation") {
    return [{ text: String(node.texExpression ?? ""), kind: "equation" }];
  }

  return node.children === undefined
    ? []
    : leaves(node.children, url, newTab, title);
}

function convert(node: unknown): BodyBlock[] {
  const item = record(node);
  if (isBodyTextValue([node])) return [item as BodyBlock];

  const type = item.type;
  const children = Array.isArray(item.children) ? item.children : [];
  const props = {
    ...(typeof item.align === "string" ? { align: item.align } : {}),
    ...(typeof item.indent === "number" ? { indent: item.indent } : {}),
    ...(typeof item.lineHeight === "number" ||
    typeof item.lineHeight === "string"
      ? { lineHeight: item.lineHeight }
      : {}),
  };

  if (type === "table") {
    return [
      {
        type: "table",
        children: children.flatMap(convert),
        ...(typeof item.marginLeft === "number"
          ? { marginLeft: item.marginLeft }
          : {}),
        ...(Array.isArray(item.colSizes)
          ? { colSizes: item.colSizes.map(Number) }
          : {}),
      },
    ];
  }

  if (type === "tr") {
    return [
      {
        type: "tableRow",
        children: children.flatMap(convert),
        ...(typeof item.size === "number" ? { size: item.size } : {}),
      },
    ];
  }

  if (type === "td" || type === "th") {
    const attrs = record(item.attributes);
    const colSpan = Number(item.colSpan ?? attrs.colspan) || 1;
    const rowSpan = Number(item.rowSpan ?? attrs.rowspan) || 1;
    const blocks = convertSequence(children);
    return [
      {
        type: "tableCell",
        children: blocks.length
          ? blocks
          : [{ type: "paragraph", content: leaves(children) }],
        ...(type === "th" ? { header: true } : {}),
        ...(colSpan > 1 ? { colSpan } : {}),
        ...(rowSpan > 1 ? { rowSpan } : {}),
        ...(typeof item.background === "string"
          ? { background: item.background }
          : {}),
        ...(item.borders && typeof item.borders === "object"
          ? { borders: record(item.borders) }
          : {}),
      },
    ];
  }

  if (type === "ul" || type === "ol") {
    return [
      {
        type: "list",
        ordered: type === "ol",
        ...(typeof item.listStyleType === "string"
          ? { listStyleType: item.listStyleType }
          : {}),
        ...(typeof item.start === "number" ? { start: item.start } : {}),
        children: convertSequence(children),
        ...props,
      },
    ];
  }

  if (type === "li") {
    return [
      {
        type: "listItem",
        children: convertSequence(children),
        ...(typeof item.checked === "boolean" ? { checked: item.checked } : {}),
        ...props,
      },
    ];
  }

  if (type === "lic") {
    const blocks: BodyBlock[] = [];
    let inline: unknown[] = [];
    const flush = () => {
      if (inline.length) {
        blocks.push({ type: "paragraph", content: leaves(inline), ...props });
        inline = [];
      }
    };

    for (const child of children) {
      const childType = record(child).type;
      if (childType === "ul" || childType === "ol") {
        flush();
        blocks.push(...convert(child));
      } else {
        inline.push(child);
      }
    }

    flush();
    return blocks.length
      ? blocks
      : [{ type: "paragraph", content: [{ text: "" }], ...props }];
  }

  if (type === "hr") return [{ type: "rule" }];

  if (type === "img" || type === "image") {
    const src =
      typeof item.url === "string"
        ? item.url
        : typeof item.src === "string"
          ? item.src
          : "";

    if (!safeImageUrl(src)) return [];

    const caption =
      typeof item.caption === "string"
        ? item.caption
        : leaves(item.caption)
            .map((leaf) => leaf.text)
            .join("");

    return [
      {
        type: "image",
        src,
        ...(typeof item.alt === "string" ? { alt: item.alt } : {}),
        ...(typeof item.title === "string" ? { title: item.title } : {}),
        ...(caption ? { caption } : {}),
        ...(typeof item.width === "number" || typeof item.width === "string"
          ? { width: item.width }
          : {}),
        ...props,
      },
    ];
  }

  if (type === "blockquote") {
    return [
      {
        type: "quote",
        children: children.some((c) => record(c).type)
          ? convertSequence(children)
          : [{ type: "paragraph", content: leaves(children) }],
        ...props,
      },
    ];
  }

  if (type === "code_block") {
    return [
      {
        type: "code",
        ...(typeof item.lang === "string" && item.lang
          ? { language: item.lang }
          : {}),
        ...(typeof item.meta === "string" && item.meta
          ? { codeMeta: item.meta }
          : {}),
        content: children.flatMap((child, index) => [
          ...(index ? [{ text: "\n" }] : []),
          ...leaves(child),
        ]),
        ...props,
      },
    ];
  }

  if (type === "toggle") {
    return [{ type: "toggle", children: convertSequence(children), ...props }];
  }

  if (type === "callout") {
    return [{ type: "quote", children: convertSequence(children), ...props }];
  }

  if (type === "equation" || type === "inline_equation") {
    return [
      {
        type: "equation",
        content: [{ text: String(item.texExpression ?? item.value ?? "") }],
      },
    ];
  }

  if (type === "p" || type === "paragraph" || /^h[1-6]$/.test(String(type))) {
    const block: BodyBlock = {
      type: /^h[1-6]$/.test(String(type)) ? "heading" : "paragraph",
      content:
        type === "paragraph" && Array.isArray(item.content)
          ? (item.content as BodyInline[])
          : leaves(children),
      ...props,
    };

    if (block.type === "heading") block.level = Number(String(type).slice(1));
    if (
      typeof item.listStyleType === "string" &&
      item.listStyleType !== "todo"
    ) {
      return [
        {
          type: "list",
          ordered: /decimal|alpha|roman/.test(item.listStyleType),
          listStyleType: item.listStyleType,
          ...(typeof item.listStart === "number"
            ? { start: item.listStart }
            : {}),
          ...props,
          children: [{ type: "listItem", children: [block] }],
        },
      ];
    }

    return [block];
  }

  const text = leaves(children);
  return text.length ? [{ type: "paragraph", content: text, ...props }] : [];
}

function convertSequence(nodes: unknown[]): RichTextValue {
  const result: RichTextValue = [];

  for (const node of nodes) {
    const converted = convert(node);

    for (const block of converted) {
      const previous = result.at(-1);
      if (
        block.type === "list" &&
        previous?.type === "list" &&
        previous.ordered === block.ordered &&
        previous.listStyleType === block.listStyleType &&
        previous.indent === block.indent &&
        block.start === undefined
      ) {
        previous.children = [
          ...(previous.children ?? []),
          ...(block.children ?? []),
        ];
      } else {
        result.push(block);
      }
    }
  }

  return result;
}

export function isBodyTextValue(value: unknown): value is RichTextValue {
  return (
    Array.isArray(value) &&
    value.every(
      (block) =>
        (record(block).type === "paragraph" &&
          Array.isArray(record(block).content)) ||
        (record(block).type === "table" &&
          Array.isArray(record(block).children) &&
          (record(block).children as unknown[]).every(
            (row) => record(row).type === "tableRow",
          )) ||
        (record(block).type === "image" &&
          typeof record(block).src === "string") ||
        [
          "heading",
          "quote",
          "list",
          "listItem",
          "code",
          "rule",
          "toggle",
          "equation",
        ].includes(String(record(block).type)),
    )
  );
}

export function toBodyTextValue(value: unknown): RichTextValue {
  if (isBodyTextValue(value)) return value.length ? value : empty();
  if (typeof value === "string") {
    return value
      .split(/\n\n+/)
      .map((text) => ({ type: "paragraph", content: [{ text }] }));
  }

  if (!Array.isArray(value)) return empty();

  const result = convertSequence(value);
  return result.length ? result : empty();
}

export function bodyTextToString(value: unknown): string {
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
