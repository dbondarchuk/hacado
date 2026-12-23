import type { BodyBlock, BodyInline } from "../../lib/body-text";
import {
  bodyTextToMarkdown,
  containsMarkdownSyntax,
  markdownToBodyText,
} from "../../lib/markdown";
import { BLOCK_TAGS, parseMixedChildren } from "./dom-parser";

function hasSemanticHtml(source: HTMLElement): boolean {
  return !!source.querySelector(
    "a[href],strong,b,em,i,u,s,strike,del,code,pre,blockquote,ul,ol,table,img,figure,hr,h1,h2,h3,h4,h5,h6,sup,sub",
  );
}

// Block-level text styles otherwise disappear when the block is converted to
// editor content. Wrap only inline children, leaving nested blocks intact.
function preserveBlockTextStyles(source: HTMLElement) {
  const properties = [
    "fontWeight",
    "fontStyle",
    "textDecoration",
    "color",
    "backgroundColor",
    "fontFamily",
    "fontSize",
    "letterSpacing",
    "textTransform",
  ] as const;

  for (const block of source.querySelectorAll<HTMLElement>(
    "p,h1,h2,h3,h4,h5,h6,li,blockquote,td,th",
  )) {
    const ancestors: HTMLElement[] = [];
    for (
      let node: HTMLElement | null = block;
      node && node !== source;
      node = node.parentElement
    ) {
      ancestors.unshift(node);
    }

    const values: Partial<Record<(typeof properties)[number], string>> = {};
    for (const ancestor of ancestors) {
      for (const property of properties) {
        if (ancestor.style[property]) {
          values[property] = ancestor.style[property];
        }
      }
    }

    if (!Object.keys(values).length) continue;

    let wrapper: HTMLSpanElement | null = null;
    for (const child of Array.from(block.childNodes)) {
      if (
        child.nodeType === 1 &&
        (BLOCK_TAGS.has((child as Element).tagName) ||
          (child as Element).matches('input[type="checkbox"]'))
      ) {
        wrapper = null;
        continue;
      }

      if (!wrapper) {
        wrapper = block.ownerDocument.createElement("span");
        for (const property of properties) {
          if (values[property]) wrapper.style[property] = values[property]!;
        }

        block.insertBefore(wrapper, child);
      }

      wrapper.appendChild(child);
    }
  }
}

/** Convert clipboard HTML or Markdown to editor blocks. Null means plain text. */
export function clipboardBlocks(
  document: Document,
  options: {
    html: string;
    markdown: string;
    text: string;
    variant: "full" | "markdown";
  },
): BodyBlock[] | null {
  const { html, text, variant } = options;
  if (options.markdown) return markdownToBodyText(options.markdown);

  const rawHtml =
    /^\s*<(?:p|div|section|article|h[1-6]|ul|ol|li|blockquote|pre|table|figure|img|hr|strong|em|b|i|u|s|del|code|span|a)\b/i.test(
      text,
    )
      ? text
      : "";

  const parseHtml = (value: string) =>
    document.defaultView
      ? new document.defaultView.DOMParser().parseFromString(value, "text/html")
          .body
      : null;

  let body = html ? parseHtml(html) : null;
  if (rawHtml && (!body || !hasSemanticHtml(body))) body = parseHtml(rawHtml);
  const markdownSyntax = containsMarkdownSyntax(text);
  if (body && (rawHtml || hasSemanticHtml(body) || !markdownSyntax)) {
    preserveBlockTextStyles(body);
    const blocks = parseMixedChildren(body);
    return variant === "markdown"
      ? markdownToBodyText(bodyTextToMarkdown(blocks))
      : blocks;
  }

  return markdownSyntax ? markdownToBodyText(text) : null;
}

/** Inline editors preserve supported marks but flatten blocks and links. */
export function clipboardInline(blocks: BodyBlock[]): BodyInline[] {
  const values: BodyInline[] = [];
  const walk = (items: BodyBlock[]) => {
    items.forEach((block, index) => {
      if (index && values.length) values.push({ text: " " });
      if (block.type === "image") {
        if (block.alt) values.push({ text: block.alt });
      } else if (block.content) {
        for (const leaf of block.content) {
          values.push({
            text: leaf.break ? " " : leaf.text.replace(/\s*\n\s*/g, " "),
            ...(leaf.marks ? { marks: leaf.marks } : {}),
          });
        }
      }

      if (block.children) walk(block.children);
    });
  };

  walk(blocks);
  return values;
}

/** GFM cells support inline content and images, but not nested blocks. */
export function clipboardMarkdownCell(blocks: BodyBlock[]): BodyBlock[] {
  const result: BodyBlock[] = [];
  let content: BodyInline[] = [];
  const separate = () => {
    if (content.length && !content.at(-1)?.text.endsWith(" ")) {
      content.push({ text: " " });
    }
  };

  const flush = () => {
    if (content.length) result.push({ type: "paragraph", content });
    content = [];
  };

  const walk = (items: BodyBlock[]) => {
    for (const block of items) {
      if (block.type === "image") {
        flush();
        result.push(block);
        continue;
      }

      if (block.content?.length) {
        separate();
        for (const leaf of block.content) {
          const text = leaf.break ? " " : leaf.text.replace(/\s*\n\s*/g, " ");
          if (text) {
            content.push({
              ...leaf,
              text,
              break: undefined,
              ...(block.type === "code"
                ? { marks: { ...leaf.marks, code: true } }
                : {}),
            });
          }
        }
      }

      if (block.children) walk(block.children);
    }
  };

  walk(blocks);
  flush();
  return result;
}
