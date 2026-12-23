import { articleHeadingStyle } from "../../lib/article-styles";
import { headingLevelStyle, headingStyle } from "../../lib/text-format-styles";
import { BLOCK_TAGS } from "./dom-parser";

export function liftCodeBlock(block: HTMLElement, root: HTMLElement) {
  const parent = block.parentElement;
  if (!parent || parent === root || !/^(P|H[1-6])$/.test(parent.tagName)) {
    return;
  }

  const before = parent.cloneNode(false) as HTMLElement;
  const after = parent.cloneNode(false) as HTMLElement;
  while (parent.firstChild && parent.firstChild !== block) {
    before.appendChild(parent.firstChild);
  }

  while (block.nextSibling) after.appendChild(block.nextSibling);
  if (before.hasChildNodes()) parent.before(before);
  parent.before(block);
  if (after.hasChildNodes()) parent.before(after);
  parent.remove();
}

export function unwrapSelectedQuotes(root: HTMLElement, range: Range): Range {
  const walker = root.ownerDocument.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
  );

  const selected: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!node.length || !range.intersectsNode(node)) continue;
    if (range.startContainer === node && range.startOffset === node.length) {
      continue;
    }

    if (range.endContainer === node && range.endOffset === 0) continue;

    selected.push(node);
  }

  if (!selected.length) return range;

  const first = selected[0];
  const last = selected[selected.length - 1];
  const startOffset = range.startContainer === first ? range.startOffset : 0;
  const endOffset = range.endContainer === last ? range.endOffset : last.length;

  while (true) {
    const quote = selected
      .map((node) => node.parentElement?.closest("blockquote"))
      .find((item): item is HTMLQuoteElement => !!item && root.contains(item));

    if (!quote) break;

    let paragraph: HTMLElement | null = null;
    for (const child of Array.from(quote.childNodes)) {
      if (child.nodeType === 1 && BLOCK_TAGS.has((child as Element).tagName)) {
        paragraph = null;
      } else {
        if (!paragraph) {
          paragraph = root.ownerDocument.createElement("p");
          quote.insertBefore(paragraph, child);
        }

        paragraph.appendChild(child);
      }
    }

    let remainingQuote: HTMLQuoteElement | null = null;
    const fragment = root.ownerDocument.createDocumentFragment();
    for (const child of Array.from(quote.childNodes)) {
      if (selected.some((node) => child.contains(node))) {
        remainingQuote = null;
        fragment.appendChild(child);
      } else {
        if (!remainingQuote) {
          remainingQuote = quote.cloneNode(false) as HTMLQuoteElement;
          fragment.appendChild(remainingQuote);
        }

        remainingQuote.appendChild(child);
      }
    }

    quote.replaceWith(fragment);
  }

  const restored = root.ownerDocument.createRange();
  restored.setStart(first, startOffset);
  restored.setEnd(last, endOffset);
  return restored;
}

export function unwrapListsFromTextBlocks(
  root: HTMLElement,
  range: Range,
): Range {
  const walker = root.ownerDocument.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
  );

  const selected: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!node.length || !range.intersectsNode(node)) continue;
    if (range.startContainer === node && range.startOffset === node.length) {
      continue;
    }

    if (range.endContainer === node && range.endOffset === 0) continue;

    selected.push(node);
  }

  if (!selected.length) return range;

  const first = selected[0];
  const last = selected[selected.length - 1];
  const start = range.startContainer === first ? range.startOffset : 0;
  const end = range.endContainer === last ? range.endOffset : last.length;
  for (const paragraph of Array.from(
    root.querySelectorAll("p,h1,h2,h3,h4,h5,h6,pre"),
  )) {
    if (
      !Array.from(paragraph.children).some((child) =>
        /^(UL|OL)$/.test(child.tagName),
      )
    ) {
      continue;
    }

    const fragment = root.ownerDocument.createDocumentFragment();
    let replacement: HTMLElement | null = null;
    for (const child of Array.from(paragraph.childNodes)) {
      if (
        child.nodeType === 1 &&
        /^(UL|OL)$/.test((child as Element).tagName)
      ) {
        replacement = null;
        fragment.appendChild(child);
      } else {
        if (!replacement) {
          replacement = paragraph.cloneNode(false) as HTMLElement;
          fragment.appendChild(replacement);
        }

        replacement.appendChild(child);
      }
    }

    paragraph.replaceWith(fragment);
  }

  const restored = root.ownerDocument.createRange();
  restored.setStart(first, start);
  restored.setEnd(last, end);
  return restored;
}

export function unwrapSelectedCodeBlocks(
  root: HTMLElement,
  range: Range,
): Range {
  const walker = root.ownerDocument.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
  );

  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!node.length || !range.intersectsNode(node)) continue;
    if (range.startContainer === node && range.startOffset === node.length) {
      continue;
    }

    if (range.endContainer === node && range.endOffset === 0) continue;

    nodes.push(node);
  }

  if (!nodes.length) return range;

  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  const start = range.startContainer === first ? range.startOffset : 0;
  const end = range.endContainer === last ? range.endOffset : last.length;
  const blocks = new Set(
    nodes
      .map((node) => node.parentElement?.closest("pre"))
      .filter(
        (block): block is HTMLPreElement => !!block && root.contains(block),
      ),
  );

  for (const block of blocks) {
    for (const child of Array.from(block.children)) {
      if (
        child.tagName === "CODE" &&
        !child.hasAttribute("data-rte-inline-code")
      ) {
        child.replaceWith(...Array.from(child.childNodes));
      }
    }
  }

  const restored = root.ownerDocument.createRange();
  restored.setStart(first, start);
  restored.setEnd(last, end);
  return restored;
}

export function unwrapCodeText(
  root: HTMLElement,
  text: Text,
  code: HTMLElement,
) {
  const before = root.ownerDocument.createRange();
  before.selectNodeContents(code);
  before.setEndBefore(text);
  const beforeContents = before.extractContents();
  const after = root.ownerDocument.createRange();
  after.selectNodeContents(code);
  after.setStartAfter(text);
  const afterContents = after.extractContents();
  if (beforeContents.hasChildNodes()) {
    const beforeCode = code.cloneNode(false) as HTMLElement;
    beforeCode.appendChild(beforeContents);
    code.before(beforeCode);
  }

  if (afterContents.hasChildNodes()) {
    const afterCode = code.cloneNode(false) as HTMLElement;
    afterCode.appendChild(afterContents);
    code.after(afterCode);
  }

  code.replaceWith(...Array.from(code.childNodes));
}

export function clearConflictingCodeMarks(root: HTMLElement, text: Text) {
  let child: Node = text;
  let parent = text.parentElement;
  while (parent && parent !== root && !BLOCK_TAGS.has(parent.tagName)) {
    const nextParent = parent.parentElement;
    const before = root.ownerDocument.createRange();
    before.selectNodeContents(parent);
    before.setEndBefore(child);
    const beforeContents = before.extractContents();
    const after = root.ownerDocument.createRange();
    after.selectNodeContents(parent);
    after.setStartAfter(child);
    const afterContents = after.extractContents();

    if (beforeContents.hasChildNodes()) {
      const beforeElement = parent.cloneNode(false) as HTMLElement;
      beforeElement.appendChild(beforeContents);
      parent.before(beforeElement);
    }

    if (afterContents.hasChildNodes()) {
      const afterElement = parent.cloneNode(false) as HTMLElement;
      afterElement.appendChild(afterContents);
      parent.after(afterElement);
    }

    if (parent.tagName === "SUP" || parent.tagName === "SUB") {
      parent.replaceWith(...Array.from(parent.childNodes));
    } else {
      for (const property of [
        "font-family",
        "font-size",
        "font-weight",
        "line-height",
        "letter-spacing",
        "text-transform",
        "background-color",
      ]) {
        parent.style.removeProperty(property);
      }

      child = parent;
    }

    parent = nextParent;
  }
}

/** Remove an inline font size from one isolated text node, preserving siblings. */
export function clearInlineFontSize(root: HTMLElement, text: Text) {
  let child: Node = text;
  let parent = text.parentElement;
  while (parent && parent !== root && !BLOCK_TAGS.has(parent.tagName)) {
    const nextParent = parent.parentElement;
    const before = root.ownerDocument.createRange();
    before.selectNodeContents(parent);
    before.setEndBefore(child);
    const beforeContents = before.extractContents();
    const after = root.ownerDocument.createRange();
    after.selectNodeContents(parent);
    after.setStartAfter(child);
    const afterContents = after.extractContents();

    if (beforeContents.hasChildNodes()) {
      const beforeElement = parent.cloneNode(false) as HTMLElement;
      beforeElement.appendChild(beforeContents);
      parent.before(beforeElement);
    }

    if (afterContents.hasChildNodes()) {
      const afterElement = parent.cloneNode(false) as HTMLElement;
      afterElement.appendChild(afterContents);
      parent.after(afterElement);
    }

    parent.style.removeProperty("font-size");
    child = parent;
    parent = nextParent;
  }
}

export function selectedBlockOffsets(root: HTMLElement, range: Range) {
  const walker = root.ownerDocument.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
  );

  const blocks = new Map<Element, { start: number; end: number }>();
  let offset = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const start = range.startContainer === node ? range.startOffset : 0;
    const end = range.endContainer === node ? range.endOffset : node.length;
    if (end > start && range.intersectsNode(node)) {
      const parent = node.parentElement;
      const block =
        parent?.closest("li") ??
        parent?.closest("p,h1,h2,h3,h4,h5,h6,pre,blockquote") ??
        root;

      const existing = blocks.get(block);
      blocks.set(block, {
        start: existing?.start ?? offset + start,
        end: offset + end,
      });
    }

    offset += node.length;
  }

  return Array.from(blocks.values());
}

export function selectionIsOnlyQuote(root: HTMLElement, range: Range): boolean {
  const walker = root.ownerDocument.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
  );

  let found = false;
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!node.length || !range.intersectsNode(node)) continue;
    if (range.startContainer === node && range.startOffset === node.length) {
      continue;
    }

    if (range.endContainer === node && range.endOffset === 0) continue;

    found = true;
    const parent = node.parentElement;
    const quote = parent?.closest("blockquote");
    if (!quote || !root.contains(quote)) return false;

    const conflicting = parent?.closest("h1,h2,h3,h4,h5,h6,li,pre");
    if (conflicting && quote.contains(conflicting)) return false;

    const outerQuote = quote.parentElement?.closest("blockquote");
    if (outerQuote && root.contains(outerQuote)) return false;
  }

  return found;
}

export function clearDefaultHeadingStyles(heading: HTMLElement) {
  const defaults = headingLevelStyle(Number(heading.tagName.slice(1)) || 2);
  if (
    heading.dataset.rteDefaultHeading === "true" &&
    heading.style.fontSize === defaults.fontSize
  ) {
    heading.style.removeProperty("font-size");
  }

  if (
    heading.style.fontWeight === String(defaults.fontWeight) ||
    (!heading.dataset.rteDefaultHeading &&
      heading.style.fontWeight === String(headingStyle.fontWeight))
  ) {
    heading.style.removeProperty("font-weight");
  }

  delete heading.dataset.rteDefaultHeading;
  if (heading.dataset.rteDefaultLineHeight === "true") {
    const articleHeight = articleHeadingStyle(
      Number(heading.tagName.slice(1)) || 2,
    ).lineHeight;

    if (
      heading.style.lineHeight === String(headingStyle.lineHeight) ||
      (heading.dataset.rteArticleLineHeight === "true" &&
        heading.style.lineHeight === String(articleHeight))
    ) {
      heading.style.removeProperty("line-height");
    }

    delete heading.dataset.rteDefaultLineHeight;
    delete heading.dataset.rteArticleLineHeight;
  }
}

export function normalizeListParagraphTypes(list: HTMLElement) {
  for (const quote of Array.from(
    list.querySelectorAll("li blockquote"),
  ).reverse()) {
    quote.replaceWith(...Array.from(quote.childNodes));
  }

  for (const block of Array.from(
    list.querySelectorAll<HTMLElement>(
      "li h1,li h2,li h3,li h4,li h5,li h6,li pre",
    ),
  )) {
    if (block.tagName !== "PRE") clearDefaultHeadingStyles(block);
    const paragraph = block.ownerDocument.createElement("p");
    paragraph.style.cssText = block.style.cssText;

    while (block.firstChild) {
      const child = block.firstChild;
      if (
        block.tagName === "PRE" &&
        child.nodeType === 1 &&
        (child as Element).tagName === "CODE" &&
        !(child as Element).hasAttribute("data-rte-inline-code")
      ) {
        while (child.firstChild) paragraph.appendChild(child.firstChild);
        block.removeChild(child);
      } else paragraph.appendChild(child);
    }

    block.replaceWith(paragraph);
  }
}

export function rangeAtTextOffsets(
  root: HTMLElement,
  start: number,
  end: number,
): Range | null {
  const walker = root.ownerDocument.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
  );

  let offset = 0;
  let startNode: Text | null = null;
  let endNode: Text | null = null;
  let startInNode = 0;
  let endInNode = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!startNode && start < offset + node.length) {
      startNode = node;
      startInNode = start - offset;
    }

    if (end <= offset + node.length && end > offset) {
      endNode = node;
      endInNode = end - offset;
      break;
    }

    offset += node.length;
  }

  if (!startNode || !endNode) return null;

  const range = root.ownerDocument.createRange();
  range.setStart(startNode, startInNode);
  range.setEnd(endNode, endInNode);
  return range;
}
