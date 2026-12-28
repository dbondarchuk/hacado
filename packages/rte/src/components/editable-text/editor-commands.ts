"use client";

import React from "react";
import {
  headingLevelStyle,
  headingStyle,
  listStyle as listFormattingStyle,
  quoteStyle,
} from "../../lib/text-format-styles";
import { codeBlockToParagraph, highlightEditableCodeBlock } from "./code-block";
import {
  clearDefaultHeadingStyles,
  liftCodeBlock,
  normalizeListParagraphTypes,
  rangeAtTextOffsets,
  selectedBlockOffsets,
  selectionIsOnlyQuote,
  unwrapListsFromTextBlocks,
  unwrapSelectedCodeBlocks,
  unwrapSelectedQuotes,
} from "./dom-operations";

export type EditorCommandOptions = {
  ref: React.RefObject<HTMLElement | null>;
  selectionRef: React.RefObject<Range | null>;
  fontSizeInputRef: React.RefObject<HTMLInputElement | null>;
  selectedAlignments: string[];
  setBlockType: React.Dispatch<React.SetStateAction<string>>;
  setSelectedStyles: React.Dispatch<
    React.SetStateAction<Record<string, string[]>>
  >;
  emit: () => void;
  saveSelection: () => void;
  restoreEditorSelection: () => void;
};

export function createEditorCommands({
  ref,
  selectionRef,
  fontSizeInputRef,
  selectedAlignments,
  setBlockType,
  setSelectedStyles,
  emit,
  saveSelection,
  restoreEditorSelection,
}: EditorCommandOptions) {
  const command = (name: string, argument?: string, singleBlock = false) => {
    const root = ref.current;
    if (!root) return;

    if (
      !singleBlock &&
      (name === "formatBlock" ||
        name === "insertOrderedList" ||
        name === "insertUnorderedList")
    ) {
      const savedRange = selectionRef.current;
      if (
        savedRange &&
        !savedRange.collapsed &&
        root.contains(savedRange.commonAncestorContainer)
      ) {
        const blocks = selectedBlockOffsets(root, savedRange);
        if (blocks.length > 1) {
          for (const block of [...blocks].reverse()) {
            const blockRange = rangeAtTextOffsets(root, block.start, block.end);
            if (!blockRange) continue;

            selectionRef.current = blockRange;
            command(name, argument, true);
          }

          const restored = rangeAtTextOffsets(
            root,
            blocks[0].start,
            blocks[blocks.length - 1].end,
          );

          if (restored) selectionRef.current = restored;
          restoreEditorSelection();
          return;
        }
      }
    }

    if (
      name === "formatBlock" &&
      argument === "blockquote" &&
      selectionRef.current &&
      selectionIsOnlyQuote(root, selectionRef.current)
    ) {
      restoreEditorSelection();
      return;
    }

    const selection = root.ownerDocument.getSelection();
    let convertedCodeToParagraph = false;
    if (
      selectionRef.current &&
      root.contains(selectionRef.current.commonAncestorContainer)
    ) {
      selection?.removeAllRanges();
      selection?.addRange(selectionRef.current);
    }

    if (
      name === "formatBlock" ||
      name === "insertOrderedList" ||
      name === "insertUnorderedList"
    ) {
      const selectedRange = selection?.rangeCount
        ? selection.getRangeAt(0)
        : null;

      if (
        selectedRange &&
        !selectedRange.collapsed &&
        root.contains(selectedRange.commonAncestorContainer)
      ) {
        const restored = unwrapSelectedQuotes(root, selectedRange);
        selection?.removeAllRanges();
        selection?.addRange(restored);
        selectionRef.current = restored.cloneRange();
      }
    }

    if (
      (name === "formatBlock" && argument !== "pre") ||
      name === "insertOrderedList" ||
      name === "insertUnorderedList"
    ) {
      let selectedRange = selection?.rangeCount
        ? selection.getRangeAt(0)
        : null;

      if (
        selectedRange &&
        root.contains(selectedRange.commonAncestorContainer)
      ) {
        for (const block of root.querySelectorAll<HTMLElement>("pre")) {
          if (selectedRange.intersectsNode(block)) {
            selectedRange = codeBlockToParagraph(block, selectedRange);
            convertedCodeToParagraph = true;
            selection?.removeAllRanges();
            selection?.addRange(selectedRange);
            selectionRef.current = selectedRange.cloneRange();
          }
        }
      }

      if (
        selectedRange &&
        !selectedRange.collapsed &&
        root.contains(selectedRange.commonAncestorContainer)
      ) {
        const restored = unwrapSelectedCodeBlocks(root, selectedRange);
        selection?.removeAllRanges();
        selection?.addRange(restored);
        selectionRef.current = restored.cloneRange();
      }
    }

    if (
      name === "formatBlock" ||
      name === "insertOrderedList" ||
      name === "insertUnorderedList"
    ) {
      const selectedRange = selection?.rangeCount
        ? selection.getRangeAt(0)
        : null;

      if (selectedRange) {
        root
          .querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6")
          .forEach((heading) => {
            if (selectedRange.collapsed) {
              if (heading.contains(selectedRange.startContainer)) {
                clearDefaultHeadingStyles(heading);
              }

              return;
            }

            const walker = root.ownerDocument.createTreeWalker(
              heading,
              NodeFilter.SHOW_TEXT,
            );

            let containsSelection = false;
            while (walker.nextNode()) {
              const node = walker.currentNode as Text;
              if (
                node.length &&
                selectedRange.intersectsNode(node) &&
                !(
                  selectedRange.startContainer === node &&
                  selectedRange.startOffset === node.length
                ) &&
                !(
                  selectedRange.endContainer === node &&
                  selectedRange.endOffset === 0
                )
              ) {
                containsSelection = true;
                break;
              }
            }

            if (!containsSelection) return;

            clearDefaultHeadingStyles(heading);
          });
      }
    }

    if (name === "formatBlock") {
      const node = selection?.anchorNode;
      const element =
        node?.nodeType === 1 ? (node as Element) : node?.parentElement;

      const list = element?.closest("li")?.parentElement;
      if (list && root.contains(list) && /^(UL|OL)$/.test(list.tagName)) {
        root.ownerDocument.execCommand(
          list.tagName === "UL" ? "insertUnorderedList" : "insertOrderedList",
        );
      }
    }

    const node = selection?.anchorNode;
    const element =
      node?.nodeType === 1 ? (node as Element) : node?.parentElement;

    const list = element?.closest("li")?.parentElement as
      | HTMLOListElement
      | HTMLUListElement
      | null;

    const isList =
      list && root.contains(list) && /^(UL|OL)$/.test(list.tagName);

    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const boundaries = range && {
      start: range.startContainer,
      startOffset: range.startOffset,
      end: range.endContainer,
      endOffset: range.endOffset,
    };

    let handled =
      convertedCodeToParagraph && name === "formatBlock" && argument === "p";

    if (
      isList &&
      (name === "insertOrderedList" || name === "insertUnorderedList")
    ) {
      const tag = name === "insertOrderedList" ? "OL" : "UL";
      normalizeListParagraphTypes(list);
      if (list.tagName !== tag) {
        const replacement = root.ownerDocument.createElement(tag.toLowerCase());
        replacement.style.cssText = list.style.cssText;
        replacement.style.listStyleType = tag === "OL" ? "decimal" : "disc";
        replacement.style.paddingLeft ||= String(
          listFormattingStyle.paddingLeft,
        );

        while (list.firstChild) replacement.appendChild(list.firstChild);
        list.replaceWith(replacement);
      }

      handled = true;
    } else if (isList && (name === "indent" || name === "outdent") && range) {
      const items = Array.from(list.children).filter(
        (item) => item.tagName === "LI" && range.intersectsNode(item),
      );

      if (name === "indent") {
        const previous = items[0]?.previousElementSibling as HTMLElement | null;
        if (previous?.tagName === "LI") {
          let nested = previous.lastElementChild as HTMLElement | null;
          if (!nested || nested.tagName !== list.tagName) {
            nested = root.ownerDocument.createElement(
              list.tagName.toLowerCase(),
            );

            nested.style.paddingLeft =
              list.style.paddingLeft || String(listFormattingStyle.paddingLeft);

            nested.style.listStyleType = list.style.listStyleType;
            previous.appendChild(nested);
          }

          items.forEach((item) => nested!.appendChild(item));
        }
      } else {
        const parentItem = list.parentElement;
        const outer = parentItem?.parentElement;
        if (
          parentItem?.tagName === "LI" &&
          outer &&
          /^(UL|OL)$/.test(outer.tagName) &&
          items.length
        ) {
          const trailing = root.ownerDocument.createElement(
            list.tagName.toLowerCase(),
          );

          trailing.style.paddingLeft =
            list.style.paddingLeft || String(listFormattingStyle.paddingLeft);

          trailing.style.listStyleType = list.style.listStyleType;
          while (items.at(-1)?.nextElementSibling) {
            trailing.appendChild(items.at(-1)!.nextElementSibling!);
          }

          if (trailing.children.length) items.at(-1)!.appendChild(trailing);
          let after: Element = parentItem;
          for (const item of items) {
            after.after(item);
            after = item;
          }

          if (!list.children.length) list.remove();
        }
      }

      handled = true;
    } else if ((name === "indent" || name === "outdent") && range) {
      const blocks = new Set<HTMLElement>();
      const addBlock = (node: Node) => {
        const parent =
          node.nodeType === Node.ELEMENT_NODE
            ? (node as Element)
            : node.parentElement;

        if (parent?.closest("li")) return;

        const block = parent?.closest<HTMLElement>(
          "p,h1,h2,h3,h4,h5,h6,pre,blockquote",
        );

        if (block && root.contains(block)) blocks.add(block);
      };

      if (range.collapsed) {
        addBlock(range.startContainer);
      } else {
        const walker = root.ownerDocument.createTreeWalker(
          root,
          NodeFilter.SHOW_TEXT,
        );

        while (walker.nextNode()) {
          const text = walker.currentNode as Text;
          if (!text.length || !range.intersectsNode(text)) continue;
          if (
            range.startContainer === text &&
            range.startOffset === text.length
          ) {
            continue;
          }

          if (range.endContainer === text && range.endOffset === 0) continue;

          addBlock(text);
        }

        root
          .querySelectorAll<HTMLElement>("p,h1,h2,h3,h4,h5,h6,pre")
          .forEach((block) => {
            if (!block.textContent && range.intersectsNode(block)) {
              addBlock(block);
            }
          });
      }

      for (const block of blocks) {
        const current = block.style.marginLeft.endsWith("em")
          ? Number.parseFloat(block.style.marginLeft) / 1.5
          : 0;

        const indent = Math.max(0, current + (name === "indent" ? 1 : -1));
        if (indent) block.style.marginLeft = `${indent * 1.5}em`;
        else block.style.removeProperty("margin-left");
      }

      handled = true;
    }

    if (
      handled &&
      boundaries &&
      root.contains(boundaries.start) &&
      root.contains(boundaries.end)
    ) {
      const restored = root.ownerDocument.createRange();
      restored.setStart(boundaries.start, boundaries.startOffset);
      restored.setEnd(boundaries.end, boundaries.endOffset);
      selection?.removeAllRanges();
      selection?.addRange(restored);
      selectionRef.current = restored.cloneRange();
    }

    if (!handled) root.ownerDocument.execCommand(name, false, argument);
    if (
      (name === "insertOrderedList" || name === "insertUnorderedList") &&
      selection?.rangeCount &&
      !selection.isCollapsed
    ) {
      const restored = unwrapListsFromTextBlocks(root, selection.getRangeAt(0));
      selection.removeAllRanges();
      selection.addRange(restored);
      selectionRef.current = restored.cloneRange();
    }

    if (
      name === "formatBlock" ||
      name === "insertOrderedList" ||
      name === "insertUnorderedList"
    ) {
      root.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((element) => {
        const heading = element as HTMLElement;
        const defaults = headingLevelStyle(Number(heading.tagName.slice(1)));
        heading.style.fontSize ||= String(defaults.fontSize);
        heading.style.fontWeight ||= String(defaults.fontWeight);
        heading.dataset.rteDefaultHeading = "true";
        if (!heading.style.lineHeight) {
          heading.style.lineHeight = String(headingStyle.lineHeight);
          heading.dataset.rteDefaultLineHeight = "true";
        }
      });

      root.querySelectorAll("blockquote").forEach((element) => {
        const quote = element as HTMLElement;
        quote.style.borderLeft ||= String(quoteStyle.borderLeft);
        quote.style.paddingLeft ||= String(quoteStyle.paddingLeft);
        quote.style.fontStyle ||= String(quoteStyle.fontStyle);
      });

      root.querySelectorAll("ul").forEach((element) => {
        const list = element as HTMLElement;
        list.style.listStyleType ||= "disc";
        list.style.paddingLeft ||= String(listFormattingStyle.paddingLeft);
      });

      if (name === "insertOrderedList" || name === "insertUnorderedList") {
        root.querySelectorAll<HTMLElement>("li > p").forEach((paragraph) => {
          paragraph.style.removeProperty("margin-left");
        });
      }

      root.querySelectorAll("ol").forEach((element) => {
        const list = element as HTMLElement;
        list.style.listStyleType ||= "decimal";
        list.style.paddingLeft ||= String(listFormattingStyle.paddingLeft);
      });

      if (
        name === "formatBlock" &&
        argument === "pre" &&
        selection?.rangeCount
      ) {
        const node = selection.anchorNode;
        const parent =
          node?.nodeType === 1 ? (node as Element) : node?.parentElement;

        const block = parent?.closest<HTMLElement>("pre");
        if (block && root.contains(block)) {
          const previous = selection.getRangeAt(0);
          const start = previous.startContainer;
          const startOffset = previous.startOffset;
          const end = previous.endContainer;
          const endOffset = previous.endOffset;
          liftCodeBlock(block, root);
          const moved = root.ownerDocument.createRange();
          if (root.contains(start) && root.contains(end)) {
            moved.setStart(start, startOffset);
            moved.setEnd(end, endOffset);
          } else {
            moved.selectNodeContents(block);
            moved.collapse(false);
          }

          const restored = highlightEditableCodeBlock(block, moved);

          if (restored) {
            selection.removeAllRanges();
            selection.addRange(restored);
            selectionRef.current = restored.cloneRange();
          }
        }
      }

      if (name === "formatBlock" && argument) setBlockType(argument);
    }

    emit();
    root.focus();
    saveSelection();
  };

  const toggleAlignment = (value: "left" | "center" | "right") => {
    const root = ref.current;
    const range = selectionRef.current;
    if (!root || !range) return;

    if (!selectedAlignments.includes(value)) {
      command(
        value === "left"
          ? "justifyLeft"
          : value === "center"
            ? "justifyCenter"
            : "justifyRight",
      );

      return;
    }

    const walker = root.ownerDocument.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
    );

    const selectedNodes: Node[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!node.length || !range.intersectsNode(node)) continue;
      if (range.startContainer === node && range.startOffset === node.length) {
        continue;
      }

      if (range.endContainer === node && range.endOffset === 0) continue;

      selectedNodes.push(node);
    }

    if (range.collapsed) selectedNodes.push(range.startContainer);

    const aligned = new Set<HTMLElement>();
    for (const node of selectedNodes) {
      let parent =
        node.nodeType === Node.ELEMENT_NODE
          ? (node as HTMLElement)
          : node.parentElement;

      while (parent && parent !== root) {
        if (parent.style.textAlign) {
          if (parent.style.textAlign === value) aligned.add(parent);
          break;
        }

        parent = parent.parentElement;
      }
    }

    for (const parent of aligned) {
      const children = parent.querySelectorAll<HTMLElement>(
        "p,h1,h2,h3,h4,h5,h6,li,pre,blockquote",
      );

      for (const child of children) {
        if (
          !selectedNodes.some((node) => child.contains(node)) &&
          !child.style.textAlign
        ) {
          child.style.textAlign = value;
        }
      }

      parent.style.removeProperty("text-align");
    }

    const selection = root.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    emit();
    root.focus();
    saveSelection();
  };

  return { command, toggleAlignment };
}
