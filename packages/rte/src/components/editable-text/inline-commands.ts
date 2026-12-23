"use client";

import { inlineCodeStyle } from "../../lib/text-format-styles";
import {
  clearConflictingCodeMarks,
  clearInlineFontSize,
  unwrapCodeText,
} from "./dom-operations";

import type { EditorCommandOptions } from "./editor-commands";

const typingMarker = "\u200b";

export function typingAnchorForRange(
  root: HTMLElement | null,
  range: Range | null,
) {
  if (!root || !range?.collapsed) return null;

  const node = range.startContainer;
  const element = node.nodeType === 1 ? (node as Element) : node.parentElement;
  const anchor = element?.closest<HTMLElement>(
    '[data-rte-typing-anchor="true"]',
  );

  return anchor && root.contains(anchor) && anchor.contains(node)
    ? anchor
    : null;
}

export function preserveTypingAnchorCaret(
  root: HTMLElement,
  pending: Range | null,
  clicked: Range | null,
) {
  if (!clicked || !pending || !typingAnchorForRange(root, pending)) {
    return clicked;
  }

  const previousRect = pending.getBoundingClientRect();
  const clickedRect = clicked.getBoundingClientRect();
  return previousRect.height &&
    clickedRect.height &&
    Math.abs(previousRect.left - clickedRect.left) < 2 &&
    Math.abs(previousRect.top - clickedRect.top) < 2
    ? pending.cloneRange()
    : clicked;
}

function typingAnchor(document: Document): HTMLSpanElement {
  const anchor = document.createElement("span");
  anchor.dataset.rteTypingAnchor = "true";
  anchor.textContent = typingMarker;
  return anchor;
}

function clearAnchors(fragment: DocumentFragment) {
  for (const anchor of fragment.querySelectorAll<HTMLElement>(
    "[data-rte-typing-anchor]",
  )) {
    const walker = fragment.ownerDocument.createTreeWalker(
      anchor,
      NodeFilter.SHOW_TEXT,
    );

    while (walker.nextNode()) {
      const text = walker.currentNode as Text;
      const index = text.data.indexOf(typingMarker);
      if (index >= 0) {
        text.deleteData(index, 1);
        break;
      }
    }

    if (anchor.textContent) {
      anchor.replaceWith(...Array.from(anchor.childNodes));
    } else anchor.remove();
  }
}

export function normalizeTypingAnchors(root: HTMLElement) {
  for (const anchor of root.querySelectorAll<HTMLElement>(
    "[data-rte-typing-anchor]",
  )) {
    if (!(anchor.textContent ?? "").replace(typingMarker, "")) continue;

    const walker = root.ownerDocument.createTreeWalker(
      anchor,
      NodeFilter.SHOW_TEXT,
    );

    while (walker.nextNode()) {
      const text = walker.currentNode as Text;
      const index = text.data.indexOf(typingMarker);
      if (index >= 0) {
        text.deleteData(index, 1);
        break;
      }
    }

    delete anchor.dataset.rteTypingAnchor;
  }
}

export function removeUnusedTypingAnchors(
  root: HTMLElement,
  selection: Selection,
) {
  if (!root.contains(selection.anchorNode)) return;

  for (const anchor of root.querySelectorAll<HTMLElement>(
    "[data-rte-typing-anchor]",
  )) {
    if (
      anchor.textContent !== typingMarker ||
      (selection.isCollapsed && anchor.contains(selection.anchorNode))
    ) {
      continue;
    }

    const code = anchor.closest<HTMLElement>("code[data-rte-inline-code]");
    anchor.remove();
    if (code && !code.textContent && !code.querySelector("br")) code.remove();
  }
}

export function createInlineCommands({
  ref,
  selectionRef,
  fontSizeInputRef,
  setSelectedStyles,
  emit,
  saveSelection,
}: Pick<
  EditorCommandOptions,
  | "ref"
  | "selectionRef"
  | "fontSizeInputRef"
  | "setSelectedStyles"
  | "emit"
  | "saveSelection"
>) {
  const toggleInlineCode = () => {
    const root = ref.current;
    const range = selectionRef.current;
    if (!root || !range || !root.contains(range.commonAncestorContainer)) {
      return;
    }

    if (range.collapsed) {
      const node = range.startContainer;
      const parent =
        node.nodeType === 1 ? (node as Element) : node.parentElement;

      if (parent?.closest("pre")) return;

      const document = root.ownerDocument;
      const anchor = typingAnchor(document);
      const code = parent?.closest<HTMLElement>("code");
      if (code && root.contains(code)) {
        const before = document.createRange();
        before.selectNodeContents(code);
        before.setEnd(range.startContainer, range.startOffset);
        const after = document.createRange();
        after.selectNodeContents(code);
        after.setStart(range.startContainer, range.startOffset);
        const beforeContents = before.cloneContents();
        const afterContents = after.cloneContents();
        clearAnchors(beforeContents);
        clearAnchors(afterContents);
        const nodes: Node[] = [];
        for (const contents of [beforeContents, afterContents]) {
          if (contents === afterContents) nodes.push(anchor);
          if (contents.textContent || contents.querySelector("br")) {
            const piece = code.cloneNode(false) as HTMLElement;
            piece.appendChild(contents);
            nodes.push(piece);
          }
        }

        code.replaceWith(...nodes);
      } else {
        range.insertNode(anchor);
        clearConflictingCodeMarks(root, anchor.firstChild as Text);
        const wrapper = document.createElement("code");
        wrapper.dataset.rteInlineCode = "true";
        Object.assign(wrapper.style, inlineCodeStyle);
        anchor.replaceWith(wrapper);
        wrapper.appendChild(anchor);
      }

      const nextRange = document.createRange();
      nextRange.setStart(anchor.firstChild!, 1);
      nextRange.collapse(true);
      selectionRef.current = nextRange.cloneRange();
      root.focus({ preventScroll: true });
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(nextRange);
      saveSelection();
      return;
    }

    const nodes: Array<{ node: Text; start: number; end: number }> = [];
    const walker = root.ownerDocument.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
    );

    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!range.intersectsNode(node) || node.parentElement?.closest("pre")) {
        continue;
      }

      const start = range.startContainer === node ? range.startOffset : 0;
      const end = range.endContainer === node ? range.endOffset : node.length;
      if (end > start) nodes.push({ node, start, end });
    }

    if (!nodes.length) return;

    const remove = nodes.some(
      ({ node }) => !!node.parentElement?.closest("code"),
    );

    const selected: Text[] = [];
    for (const { node, start, end } of nodes.reverse()) {
      if (end < node.length) node.splitText(end);
      const text = start ? node.splitText(start) : node;
      const code = text.parentElement?.closest("code");
      if (remove && code && root.contains(code)) {
        unwrapCodeText(root, text, code);
      } else if (!remove && !code) {
        clearConflictingCodeMarks(root, text);
        const wrapper = root.ownerDocument.createElement("code");
        wrapper.dataset.rteInlineCode = "true";
        Object.assign(wrapper.style, inlineCodeStyle);
        text.replaceWith(wrapper);
        wrapper.appendChild(text);
      }

      selected.unshift(text);
    }

    const nextRange = root.ownerDocument.createRange();
    nextRange.setStartBefore(selected[0]);
    nextRange.setEndAfter(selected[selected.length - 1]);
    selectionRef.current = nextRange.cloneRange();
    root.focus();
    const selection = root.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(nextRange);
    emit();
    saveSelection();
  };

  const inlineStyle = (
    property:
      | "fontSize"
      | "fontFamily"
      | "fontWeight"
      | "letterSpacing"
      | "textTransform"
      | "color"
      | "backgroundColor"
      | "lineHeight",
    value: string,
    restoreFocus = true,
  ) => {
    const root = ref.current;
    const range = selectionRef.current;
    if (!root || !range || !root.contains(range.commonAncestorContainer)) {
      return;
    }

    if (range.collapsed) {
      const document = root.ownerDocument;
      const node = range.startContainer;
      const parent =
        node.nodeType === 1 ? (node as HTMLElement) : node.parentElement;

      if (property === "lineHeight" && root.tagName !== "SPAN") {
        const block = parent?.closest<HTMLElement>(
          "p,h1,h2,h3,h4,h5,h6,pre,li,blockquote",
        );

        if (!block || !root.contains(block)) return;

        block.style.lineHeight = value;
        delete block.dataset.rteDefaultLineHeight;
        delete block.dataset.rteDefaultCodeLineHeight;
        root.focus({ preventScroll: true });
        const selection = document.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        emit();
        saveSelection();
        return;
      }

      let anchor = parent?.closest<HTMLElement>(
        '[data-rte-typing-anchor="true"]',
      );

      if (
        !anchor ||
        !root.contains(anchor) ||
        !anchor.contains(node) ||
        anchor.textContent !== typingMarker
      ) {
        anchor = typingAnchor(document);
        range.insertNode(anchor);
      }

      if (property === "fontSize" && !value) {
        clearInlineFontSize(root, anchor.firstChild as Text);
      }

      anchor.style[property] = value;
      const nextRange = document.createRange();
      nextRange.setStart(anchor.firstChild!, 1);
      nextRange.collapse(true);
      selectionRef.current = nextRange.cloneRange();
      root.focus({ preventScroll: true });
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(nextRange);
      saveSelection();
      return;
    }

    const textNodes: Array<{ node: Text; start: number; end: number }> = [];
    const walker = root.ownerDocument.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
    );

    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!range.intersectsNode(node)) continue;

      const start = range.startContainer === node ? range.startOffset : 0;
      const end = range.endContainer === node ? range.endOffset : node.length;
      if (end > start) textNodes.push({ node, start, end });
    }

    const spans: HTMLSpanElement[] = [];
    for (const { node, start, end } of textNodes.reverse()) {
      if (end < node.length) node.splitText(end);
      const selected = start ? node.splitText(start) : node;
      if (property === "fontSize" && !value) {
        clearInlineFontSize(root, selected);
      }

      let target: Node = selected;
      const code = selected.parentElement?.closest("code");
      if (code && root.contains(code) && !code.closest("pre")) {
        const fontFamily = code.style.fontFamily;
        unwrapCodeText(root, selected, code);
        const wrapper = root.ownerDocument.createElement("code");
        wrapper.dataset.rteInlineCode = "true";
        Object.assign(wrapper.style, inlineCodeStyle);
        if (property === "fontFamily") wrapper.style.fontFamily = value;
        else if (fontFamily) wrapper.style.fontFamily = fontFamily;

        selected.replaceWith(wrapper);
        wrapper.appendChild(selected);
        target = wrapper;
      }

      const span = root.ownerDocument.createElement("span");
      span.style[property] = value;
      target.parentNode?.replaceChild(span, target);
      span.appendChild(target);
      spans.unshift(span);
    }

    if (!spans.length) return;

    const nextRange = root.ownerDocument.createRange();
    nextRange.setStartBefore(spans[0]);
    nextRange.setEndAfter(spans.at(-1)!);
    selectionRef.current = nextRange.cloneRange();
    const inputHasFocus =
      !restoreFocus &&
      root.ownerDocument.activeElement === fontSizeInputRef.current;

    if (!inputHasFocus) {
      const selection = root.ownerDocument.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(nextRange);
    }

    emit();
    if (restoreFocus) root.focus();
    if (inputHasFocus) {
      setSelectedStyles((current) => ({ ...current, [property]: [value] }));
    } else {
      saveSelection();
    }
  };

  return { toggleInlineCode, inlineStyle };
}
