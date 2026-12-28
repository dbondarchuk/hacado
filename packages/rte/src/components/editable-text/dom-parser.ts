import { articleHeadingStyle } from "../../lib/article-styles";
import type { BodyBlock, BodyInline } from "../../lib/body-text";
import { safeImageUrl } from "../../lib/body-text";
import { codeText } from "../../lib/code-text";

export function parseInline(
  node: Node,
  marks: BodyInline["marks"] = {},
  url?: string,
  newTab = false,
  title?: string,
): BodyInline[] {
  if (node.nodeType === 3) {
    const text = node.parentElement?.hasAttribute("data-rte-typing-anchor")
      ? (node.textContent ?? "").replace("\u200b", "")
      : (node.textContent ?? "");

    if (!text && node.parentElement?.hasAttribute("data-rte-typing-anchor")) {
      return [];
    }

    return [
      {
        text,
        ...(Object.keys(marks).length ? { marks } : {}),
        ...(url ? { url } : {}),
        ...(url && newTab ? { newTab: true } : {}),
        ...(url && title ? { title } : {}),
      },
    ];
  }

  if (node.nodeType !== 1) return [];

  const element = node as HTMLElement;
  if (
    ["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "META", "LINK"].includes(
      element.tagName,
    )
  ) {
    return [];
  }

  const kind = element.getAttribute("data-body-kind");
  if (kind === "date" || kind === "equation") {
    return [{ text: element.textContent ?? "", kind }];
  }

  if (element.tagName === "BR") {
    return element.dataset.rteEmptyLine === "true"
      ? []
      : [{ text: "\n", break: true }];
  }

  const next = { ...marks };
  if (["B", "STRONG"].includes(element.tagName)) next.bold = true;
  if (["I", "EM"].includes(element.tagName)) next.italic = true;
  if (element.tagName === "U") next.underline = true;
  if (["S", "STRIKE", "DEL"].includes(element.tagName)) {
    next.strikethrough = true;
  }

  if (element.tagName === "CODE") next.code = true;
  if (element.tagName === "SUP") next.superscript = true;
  if (element.tagName === "SUB") next.subscript = true;
  const defaultLink =
    element.tagName === "A" && element.dataset.rteDefaultLinkStyle === "true";

  const fontWeight =
    defaultLink && element.style.fontWeight === "500"
      ? ""
      : element.style.fontWeight;

  if (fontWeight) {
    if (fontWeight === "bold" || Number.parseInt(fontWeight, 10) >= 600) {
      next.bold = true;
    } else if (
      fontWeight === "normal" ||
      Number.parseInt(fontWeight, 10) < 600
    ) {
      delete next.bold;
    }
  }

  if (
    element.style.fontStyle === "italic" ||
    element.style.fontStyle === "oblique"
  ) {
    next.italic = true;
  } else if (element.style.fontStyle === "normal") delete next.italic;

  const decoration = `${element.style.textDecoration} ${element.style.textDecorationLine}`;
  if (element.tagName !== "A" && decoration.includes("underline")) {
    next.underline = true;
  }

  if (decoration.includes("line-through")) next.strikethrough = true;
  if (element.tagName === "FONT") {
    const color = element.getAttribute("color");
    const family = element.getAttribute("face");
    if (color) next.color = color;
    if (family) next.fontFamily = family;
  }

  const ownCodeStyle =
    element.tagName === "CODE" && element.dataset.rteInlineCode === "true";

  if (
    !ownCodeStyle &&
    element.style.color &&
    !(defaultLink && element.style.color === "hsl(var(--primary))")
  ) {
    next.color = element.style.color;
  }

  if (!ownCodeStyle && element.style.backgroundColor) {
    next.backgroundColor = element.style.backgroundColor;
  }

  if (!ownCodeStyle && element.style.fontFamily) {
    next.fontFamily = element.style.fontFamily;
  }

  if (!ownCodeStyle && element.style.fontSize) {
    next.fontSize = element.style.fontSize;
  }

  if (!ownCodeStyle && fontWeight) {
    next.fontWeight = fontWeight;
  }

  if (!ownCodeStyle && element.style.lineHeight) {
    const height = Number.parseFloat(element.style.lineHeight);
    if (Number.isFinite(height)) next.lineHeight = height;
  }

  if (!ownCodeStyle && element.style.letterSpacing) {
    next.letterSpacing = element.style.letterSpacing;
  }

  if (!ownCodeStyle && element.style.textTransform) {
    next.textTransform = element.style.textTransform;
  }

  const href =
    element.tagName === "A" ? (element.getAttribute("href") ?? undefined) : url;

  const targetBlank =
    element.tagName === "A"
      ? element.getAttribute("target") === "_blank"
      : newTab;

  const linkTitle =
    element.tagName === "A"
      ? (element.getAttribute("title") ?? undefined)
      : title;

  return Array.from(element.childNodes).flatMap((child) =>
    parseInline(child, next, href, targetBlank, linkTitle),
  );
}

function parseBlock(element: Element): BodyBlock[] {
  const tag = element.tagName.toLowerCase();
  const htmlElement = element as HTMLElement;
  if (htmlElement.hasAttribute("data-rte-image-upload")) {
    const src = htmlElement.dataset.rtePreviousSrc;
    return src && safeImageUrl(src)
      ? [
          {
            type: "image",
            src,
            ...(htmlElement.dataset.rtePreviousAlt
              ? { alt: htmlElement.dataset.rtePreviousAlt }
              : {}),
            ...(htmlElement.dataset.rtePreviousTitle
              ? { title: htmlElement.dataset.rtePreviousTitle }
              : {}),
            ...(htmlElement.dataset.rtePreviousLinkUrl
              ? { linkUrl: htmlElement.dataset.rtePreviousLinkUrl }
              : {}),
            ...(htmlElement.dataset.rtePreviousLinkTitle
              ? { linkTitle: htmlElement.dataset.rtePreviousLinkTitle }
              : {}),
            ...(htmlElement.dataset.rtePreviousLinkNewTab === "true"
              ? { linkNewTab: true }
              : {}),
            ...(htmlElement.dataset.rtePreviousCaption
              ? { caption: htmlElement.dataset.rtePreviousCaption }
              : {}),
            ...(htmlElement.dataset.rtePreviousWidth
              ? { width: htmlElement.dataset.rtePreviousWidth }
              : {}),
            ...(htmlElement.dataset.rtePreviousAlign
              ? { align: htmlElement.dataset.rtePreviousAlign }
              : {}),
          },
        ]
      : [];
  }

  if (tag === "figure" || tag === "img") {
    const image =
      tag === "img"
        ? (htmlElement as HTMLImageElement)
        : element.querySelector("img");

    const src = image?.getAttribute("src") ?? "";
    const caption =
      tag === "figure"
        ? (element.querySelector("figcaption")?.textContent ?? "")
        : "";

    if (!safeImageUrl(src)) {
      const text = caption || image?.getAttribute("alt") || "";
      return text ? [{ type: "paragraph", content: [{ text }] }] : [];
    }

    const link = image?.closest<HTMLAnchorElement>("a[href]");

    const width =
      tag === "figure" ? htmlElement.style.width : image?.style.width;

    return [
      {
        type: "image",
        src,
        ...(image?.getAttribute("alt")
          ? { alt: image.getAttribute("alt")! }
          : {}),
        ...(caption ? { caption } : {}),
        ...(image?.getAttribute("title")
          ? { title: image.getAttribute("title")! }
          : {}),
        ...(link?.getAttribute("href")
          ? { linkUrl: link.getAttribute("href")! }
          : {}),
        ...(link?.getAttribute("title")
          ? { linkTitle: link.getAttribute("title")! }
          : {}),
        ...(link?.getAttribute("target") === "_blank"
          ? { linkNewTab: true }
          : {}),
        ...(width && width !== "fit-content" ? { width } : {}),
        ...(htmlElement.dataset.rteImageAlign
          ? { align: htmlElement.dataset.rteImageAlign }
          : {}),
      },
    ];
  }

  if (tag === "table") {
    const rows = Array.from(element.querySelectorAll("tr")).filter(
      (row) => row.closest("table") === element,
    );

    const cols = Array.from(
      element.querySelectorAll(":scope > colgroup > col"),
    );

    const colSizes = cols.map(
      (col) => Number.parseFloat((col as HTMLElement).style.width) || 0,
    );

    return [
      {
        type: "table",
        children: rows.flatMap(parseBlock),
        ...(colSizes.some(Boolean) ? { colSizes } : {}),
        ...(htmlElement.dataset.rteTableAlign
          ? { align: htmlElement.dataset.rteTableAlign }
          : {}),
        ...(!htmlElement.dataset.rteTableAlign && htmlElement.style.marginLeft
          ? { marginLeft: Number.parseFloat(htmlElement.style.marginLeft) || 0 }
          : {}),
      },
    ];
  }

  if (tag === "tr") {
    const size = Number.parseFloat(htmlElement.style.height);
    return [
      {
        type: "tableRow",
        children: Array.from(element.children)
          .filter((cell) => ["TD", "TH"].includes(cell.tagName))
          .flatMap(parseBlock),
        ...(size ? { size } : {}),
      },
    ];
  }

  if (tag === "td" || tag === "th") {
    const cell = element as HTMLTableCellElement;
    let borders: Record<string, unknown> | undefined;
    try {
      if (cell.dataset.rteBorders) {
        borders = JSON.parse(cell.dataset.rteBorders);
      }
    } catch {
      /* Ignore invalid pasted metadata. */
    }

    return [
      {
        type: "tableCell",
        children: parseMixedChildren(element),
        ...(tag === "th" ? { header: true } : {}),
        ...(cell.colSpan > 1 ? { colSpan: cell.colSpan } : {}),
        ...(cell.rowSpan > 1 ? { rowSpan: cell.rowSpan } : {}),
        ...(cell.style.backgroundColor
          ? { background: cell.style.backgroundColor }
          : {}),
        ...(cell.dataset.rteTableCellAlign ||
        (cell.style.textAlign && cell.style.textAlign !== "left")
          ? { align: cell.dataset.rteTableCellAlign || cell.style.textAlign }
          : {}),
        ...(borders ? { borders } : {}),
      },
    ];
  }

  const bodyType = htmlElement.getAttribute("data-body-type");
  if (bodyType === "toggle") {
    return [{ type: "toggle", children: parseMixedChildren(element) }];
  }

  if (bodyType === "equation") {
    return [
      { type: "equation", content: [{ text: element.textContent ?? "" }] },
    ];
  }

  const content = Array.from(element.childNodes).flatMap((child) =>
    tag === "pre" &&
    child.nodeType === 1 &&
    (child as Element).tagName === "CODE"
      ? Array.from(child.childNodes).flatMap((node) => parseInline(node))
      : parseInline(child),
  );

  const style = {
    ...(htmlElement.style?.textAlign
      ? { align: htmlElement.style.textAlign }
      : {}),
    ...(htmlElement.style?.lineHeight &&
    !(
      htmlElement.dataset.rteDefaultLineHeight === "true" &&
      (htmlElement.style.lineHeight === "1.25" ||
        (htmlElement.dataset.rteArticleLineHeight === "true" &&
          htmlElement.style.lineHeight ===
            String(articleHeadingStyle(Number(tag.slice(1))).lineHeight)))
    ) &&
    !(
      htmlElement.dataset.rteDefaultCodeLineHeight === "true" &&
      (htmlElement.style.lineHeight === "1.5" ||
        (htmlElement.dataset.rteArticleCodeLineHeight === "true" &&
          htmlElement.style.lineHeight === "normal"))
    )
      ? { lineHeight: htmlElement.style.lineHeight }
      : {}),
    ...(htmlElement.style?.marginLeft?.endsWith("em") &&
    !(tag === "p" && element.parentElement?.tagName === "LI")
      ? { indent: Number.parseFloat(htmlElement.style.marginLeft) / 1.5 }
      : {}),
  };

  if (/^(p|h[1-6])$/.test(tag) && element.querySelector("img")) {
    const result: BodyBlock[] = [];
    let startNode: Node = element;
    let startOffset = 0;
    const appendText = (endNode: Node, endOffset: number) => {
      const range = element.ownerDocument.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);
      const content = Array.from(range.cloneContents().childNodes).flatMap(
        (node) => parseInline(node),
      );

      if (content.length) {
        result.push({
          type: tag === "p" ? "paragraph" : "heading",
          ...(tag === "p" ? {} : { level: Number(tag.slice(1)) }),
          content,
          ...style,
        });
      }
    };

    for (const image of element.querySelectorAll("img")) {
      const parent = image.parentNode!;
      const index = Array.prototype.indexOf.call(parent.childNodes, image);
      appendText(parent, index);
      result.push(...parseBlock(image));
      startNode = parent;
      startOffset = index + 1;
    }

    appendText(element, element.childNodes.length);
    return result;
  }

  if (tag === "ul" || tag === "ol") {
    return [
      {
        type: "list",
        ordered: tag === "ol",
        ...(htmlElement.style?.listStyleType
          ? { listStyleType: htmlElement.style.listStyleType }
          : {}),
        ...(tag === "ol" && element.getAttribute("start")
          ? { start: Number(element.getAttribute("start")) }
          : {}),
        children: Array.from(element.children).flatMap(parseBlock),
        ...style,
      },
    ];
  }

  if (tag === "li") {
    return [
      {
        type: "listItem",
        ...(element.querySelector<HTMLInputElement>(
          ':scope > input[type="checkbox"]',
        )
          ? {
              checked: element.querySelector<HTMLInputElement>(
                ':scope > input[type="checkbox"]',
              )!.checked,
            }
          : {}),
        children: parseMixedChildren(element),
        ...style,
      },
    ];
  }

  if (tag === "blockquote") {
    return [
      {
        type: "quote",
        children: parseMixedChildren(element),
        ...style,
      },
    ];
  }

  if (tag === "hr") return [{ type: "rule" }];

  if (tag === "pre") {
    const languageClass = [
      ...Array.from(element.classList),
      ...Array.from(element.querySelector("code")?.classList ?? []),
    ].find((name) => /^(?:lang|language)-[\w-]+$/i.test(name));

    const language =
      htmlElement.dataset.codeLanguage ||
      languageClass?.replace(/^(?:lang|language)-/i, "");

    return [
      {
        type: "code",
        content: [{ text: codeText(element) }],
        ...(language ? { language } : {}),
        ...(htmlElement.dataset.codeMeta
          ? { codeMeta: htmlElement.dataset.codeMeta }
          : {}),
        ...style,
      },
    ];
  }

  if (
    [
      "div",
      "section",
      "article",
      "main",
      "header",
      "footer",
      "address",
    ].includes(tag) &&
    Array.from(element.children).some((child) => BLOCK_TAGS.has(child.tagName))
  ) {
    return parseMixedChildren(element);
  }

  return [
    {
      type: /^h[1-6]$/.test(tag) ? "heading" : "paragraph",
      ...(/^h[1-6]$/.test(tag) ? { level: Number(tag.slice(1)) } : {}),
      content,
      ...style,
    },
  ];
}

export const BLOCK_TAGS = new Set([
  "TABLE",
  "P",
  "DIV",
  "SECTION",
  "ARTICLE",
  "MAIN",
  "HEADER",
  "FOOTER",
  "ADDRESS",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "UL",
  "OL",
  "LI",
  "PRE",
  "HR",
  "FIGURE",
  "IMG",
]);

export function parseMixedChildren(element: Element): BodyBlock[] {
  const blocks: BodyBlock[] = [];
  let content: BodyInline[] = [];
  const flush = () => {
    if (content.length) blocks.push({ type: "paragraph", content });
    content = [];
  };

  const hasBlocks = Array.from(element.children).some((child) =>
    BLOCK_TAGS.has(child.tagName),
  );

  for (const child of element.childNodes) {
    if (child.nodeType === 3 && hasBlocks && !child.textContent?.trim()) {
      continue;
    }

    if (child.nodeType === 1 && BLOCK_TAGS.has((child as Element).tagName)) {
      flush();
      blocks.push(...parseBlock(child as Element));
    } else {
      content.push(...parseInline(child));
    }
  }

  flush();
  return blocks.length
    ? blocks
    : [{ type: "paragraph", content: [{ text: "" }] }];
}
