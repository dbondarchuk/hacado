import {
  codeBlockCellMinWidth,
  codeBlockStyle,
  isCodeLanguageSupported,
} from "../../lib/code-syntax";
import { codeText } from "../../lib/code-text";

function offsetInBlock(block: HTMLElement, node: Node, offset: number): number {
  const before = block.ownerDocument.createRange();
  before.selectNodeContents(block);
  before.setEnd(node, offset);
  return codeText(before.cloneContents()).length;
}

function positionAt(block: HTMLElement, offset: number): [Node, number] {
  const walker = block.ownerDocument.createTreeWalker(
    block,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
  );

  let last: Text | undefined;
  while (walker.nextNode()) {
    const current = walker.currentNode;
    if (current.nodeType === 1) {
      const element = current as Element;
      if (
        element.tagName === "BR" &&
        !element.hasAttribute("data-rte-code-sentinel")
      ) {
        const index = Array.prototype.indexOf.call(
          element.parentNode!.childNodes,
          element,
        );

        if (offset <= 1) return [element.parentNode!, index + offset];

        offset -= 1;
      }

      continue;
    }

    const text = current as Text;
    last = text;
    if (offset <= text.length) return [text, offset];

    offset -= text.length;
  }

  return last ? [last, last.length] : [block.firstChild ?? block, 0];
}

export function highlightEditableCodeBlock(
  block: HTMLElement,
  range?: Range | null,
): Range | null {
  const text = codeText(block);
  const start =
    range && block.contains(range.startContainer)
      ? offsetInBlock(block, range.startContainer, range.startOffset)
      : null;

  const end =
    range && block.contains(range.endContainer)
      ? offsetInBlock(block, range.endContainer, range.endOffset)
      : null;

  const startNode = range?.startContainer;
  const startOffset = range?.startOffset;
  const endNode = range?.endContainer;
  const endOffset = range?.endOffset;

  const lineHeight =
    block.dataset.rteDefaultCodeLineHeight === "true"
      ? ""
      : block.style.lineHeight;

  Object.assign(block.style, codeBlockStyle);
  if (block.closest("td,th")) {
    block.style.minWidth = codeBlockCellMinWidth;
    block.dataset.rteCodeCellMinWidth = "true";
  }

  if (lineHeight) block.style.lineHeight = lineHeight;
  if (!lineHeight) block.dataset.rteDefaultCodeLineHeight = "true";
  block.dataset.rteCodeBlock = "true";
  let code = block.querySelector<HTMLElement>(":scope > code");
  if (
    !code ||
    block.childNodes.length !== 1 ||
    code.querySelector("[data-rte-syntax-token]")
  ) {
    code = block.ownerDocument.createElement("code");
    code.textContent = text;
    if (text.endsWith("\n")) {
      const sentinel = block.ownerDocument.createElement("br");
      sentinel.dataset.rteCodeSentinel = "true";
      code.appendChild(sentinel);
    }

    block.replaceChildren(code);
  } else if (range) {
    code.style.fontFamily = "inherit";
    code.style.fontSize = "inherit";
    // Keeping the editable nodes intact preserves the browser's undo history.
    if (!isCodeLanguageSupported(block.dataset.codeLanguage)) {
      code.style.removeProperty("color");
      code.style.removeProperty("caret-color");
      delete code.dataset.rteSyntaxHidden;
    }

    return range.cloneRange();
  }

  code.style.fontFamily = "inherit";
  code.style.fontSize = "inherit";
  if (
    !range ||
    !startNode ||
    startOffset === undefined ||
    !endNode ||
    endOffset === undefined
  ) {
    return null;
  }

  const restored = block.ownerDocument.createRange();
  const [newStart, newStartOffset] =
    start === null ? [startNode, startOffset] : positionAt(block, start);

  const [newEnd, newEndOffset] =
    end === null ? [endNode, endOffset] : positionAt(block, end);

  restored.setStart(newStart, newStartOffset);
  restored.setEnd(newEnd, newEndOffset);
  return restored;
}

export function clearCodeBlockStyles(block: HTMLElement) {
  if (block.dataset.rteCodeBlock !== "true") return;

  for (const name of [
    "position",
    "font-family",
    "font-size",
    "font-style",
    "font-weight",
    "letter-spacing",
    "text-transform",
    "tab-size",
    "white-space",
    "overflow-wrap",
    "background-color",
    "border-radius",
    "padding",
  ]) {
    block.style.removeProperty(name);
  }

  if (block.dataset.rteDefaultCodeLineHeight === "true") {
    block.style.removeProperty("line-height");
  }

  if (block.dataset.rteCodeCellMinWidth === "true") {
    block.style.removeProperty("min-width");
    delete block.dataset.rteCodeCellMinWidth;
  }

  delete block.dataset.rteDefaultCodeLineHeight;
  delete block.dataset.rteCodeBlock;
  delete block.dataset.codeLanguage;
}

export function codeBlockToParagraph(block: HTMLElement, range: Range): Range {
  const text = codeText(block);
  const start = block.contains(range.startContainer)
    ? offsetInBlock(block, range.startContainer, range.startOffset)
    : null;

  const end = block.contains(range.endContainer)
    ? offsetInBlock(block, range.endContainer, range.endOffset)
    : null;

  const startNode = range.startContainer;
  const startOffset = range.startOffset;
  const endNode = range.endContainer;
  const endOffset = range.endOffset;
  clearCodeBlockStyles(block);
  const paragraph = block.ownerDocument.createElement("p");
  paragraph.style.cssText = block.style.cssText;
  text.split("\n").forEach((line, index) => {
    if (index) paragraph.appendChild(block.ownerDocument.createElement("br"));
    if (line) paragraph.appendChild(block.ownerDocument.createTextNode(line));
  });

  block.replaceWith(paragraph);
  const restored = paragraph.ownerDocument.createRange();
  const [newStart, newStartOffset] =
    start === null ? [startNode, startOffset] : positionAt(paragraph, start);

  const [newEnd, newEndOffset] =
    end === null ? [endNode, endOffset] : positionAt(paragraph, end);

  restored.setStart(newStart, newStartOffset);
  restored.setEnd(newEnd, newEndOffset);
  return restored;
}

export function exitCodeBlock(block: HTMLElement, range: Range): Range | null {
  if (!range.collapsed || !block.contains(range.startContainer)) return null;
  if (offsetInBlock(block, range.startContainer, range.startOffset) !== 0) {
    return null;
  }

  return codeBlockToParagraph(block, range);
}

export function exitCodeBlockAtEnd(
  block: HTMLElement,
  range: Range,
): Range | null {
  if (!range.collapsed || !block.contains(range.startContainer)) return null;

  const text = codeText(block);
  if (
    (text && !text.endsWith("\n")) ||
    offsetInBlock(block, range.startContainer, range.startOffset) !==
      text.length
  ) {
    return null;
  }

  const document = block.ownerDocument;
  const paragraph = document.createElement("p");
  if (block.style.textAlign) paragraph.style.textAlign = block.style.textAlign;
  if (block.style.marginLeft) {
    paragraph.style.marginLeft = block.style.marginLeft;
  }

  const sentinel = document.createElement("br");
  sentinel.dataset.rteEmptyLine = "true";
  paragraph.appendChild(sentinel);

  if (!text) {
    block.replaceWith(paragraph);
  } else {
    const remaining = text.slice(0, -1);
    const code = document.createElement("code");
    code.textContent = remaining;
    if (remaining.endsWith("\n")) {
      const codeSentinel = document.createElement("br");
      codeSentinel.dataset.rteCodeSentinel = "true";
      code.appendChild(codeSentinel);
    }

    block.replaceChildren(code);
    highlightEditableCodeBlock(block);
    block.after(paragraph);
  }

  const restored = document.createRange();
  restored.setStart(paragraph, 0);
  restored.collapse(true);
  return restored;
}

export function normalizeTrailingCodeBreak(block: HTMLElement): void {
  const selection = block.ownerDocument.getSelection();
  const node = selection?.anchorNode;
  const code = block.querySelector(":scope > code");
  if (
    selection?.isCollapsed &&
    node === code &&
    code?.lastElementChild?.tagName === "BR" &&
    code.lastChild === code.lastElementChild &&
    selection.anchorOffset === code.childNodes.length - 1
  ) {
    (code.lastElementChild as HTMLElement).dataset.rteCodeSentinel = "true";
    return;
  }

  if (
    !selection?.isCollapsed ||
    selection.anchorOffset !== 0 ||
    node?.nodeType !== 3 ||
    node.textContent !== "\n" ||
    node !== code?.lastChild
  ) {
    return;
  }

  const sentinel = block.ownerDocument.createElement("br");
  sentinel.dataset.rteCodeSentinel = "true";
  node.parentNode!.replaceChild(sentinel, node);
  const range = block.ownerDocument.createRange();
  range.setStartBefore(sentinel);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

export function isAtCodeBlockEnd(block: HTMLElement, range: Range): boolean {
  return (
    range.collapsed &&
    block.contains(range.startContainer) &&
    offsetInBlock(block, range.startContainer, range.startOffset) ===
      codeText(block).length
  );
}
