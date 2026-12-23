"use client";

import React from "react";
import { safeLinkUrl } from "../../lib/body-text";
import { positionInPortalHost } from "../portal-position";
import { removeUnusedTypingAnchors } from "./inline-commands";

type SetState<T> = React.Dispatch<React.SetStateAction<T>>;
type SelectionOptions = {
  ref: React.RefObject<HTMLElement | null>;
  selectionRef: React.RefObject<Range | null>;
  inline: boolean;
  disabled: boolean;
  fixedToolbar: boolean;
  portalElement?: HTMLElement | null;
  toolbarRef: React.RefObject<HTMLDivElement | null>;
  fixedToolbarRef: React.RefObject<HTMLDivElement | null>;
  setToolbarPosition: SetState<{ top: number; left: number } | null>;
  setLinkAction: SetState<{ href: string; top: number; left: number } | null>;
  moreOpen: boolean;
  blockMenuOpen: boolean;
  listStyleOpen: boolean;
  codeLanguageOpen: boolean;
  imageOpen: boolean;
  contextMenuOpenRef: React.RefObject<boolean>;
  alignMenuOpen: boolean;
  linkOpen: boolean;
  openPicker: "color" | "backgroundColor" | null;
  openFontMenu: "size" | "family" | "weight" | null;
  setCaretToolbar: SetState<boolean>;
  setSelectedStyles: SetState<Record<string, string[]>>;
  setActive: SetState<Record<string, boolean>>;
  setSelectedTypes: SetState<string[]>;
  setBlockType: SetState<string>;
  selectedListRef: React.RefObject<HTMLElement | null>;
  setListStyle: SetState<string>;
  setSelectedAlignments: SetState<string[]>;
  setAlignment: SetState<string>;
};

export function createSelectionController({
  ref,
  selectionRef,
  inline,
  setToolbarPosition,
  disabled,
  fixedToolbar,
  portalElement,
  setLinkAction,
  moreOpen,
  blockMenuOpen,
  listStyleOpen,
  codeLanguageOpen,
  imageOpen,
  contextMenuOpenRef,
  alignMenuOpen,
  linkOpen,
  openPicker,
  openFontMenu,
  toolbarRef,
  fixedToolbarRef,
  setCaretToolbar,
  setSelectedStyles,
  setActive,
  setSelectedTypes,
  setBlockType,
  selectedListRef,
  setListStyle,
  setSelectedAlignments,
  setAlignment,
}: SelectionOptions) {
  const updateToolbarPosition = () => {
    const root = ref.current;
    const range = selectionRef.current;
    if (!root || !range || !root.contains(range.commonAncestorContainer)) {
      return;
    }

    let rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      const node = range.startContainer;
      const element =
        node.nodeType === 1 ? (node as Element) : node.parentElement;

      rect = element?.getBoundingClientRect() ?? root.getBoundingClientRect();
    }

    if (portalElement) {
      setToolbarPosition(
        positionInPortalHost(
          rect,
          portalElement,
          root.ownerDocument.defaultView!,
          -8,
        ),
      );
    } else {
      const rootRect = root.parentElement!.getBoundingClientRect();
      setToolbarPosition({
        top: rect.top - rootRect.top - 8,
        left: rect.left + rect.width / 2 - rootRect.left,
      });
    }
  };

  const restoreEditorSelection = () => {
    const root = ref.current;
    const range = selectionRef.current;
    if (
      !root ||
      !range ||
      (inline && range.collapsed) ||
      !root.contains(range.commonAncestorContainer)
    ) {
      selectionRef.current = null;
      setToolbarPosition(null);
      return;
    }

    root.focus({ preventScroll: true });
    const selection = root.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    saveSelection();
  };

  const saveSelection = () => {
    const root = ref.current;
    const selection = root?.ownerDocument.getSelection();
    if (root && selection?.rangeCount) {
      removeUnusedTypingAnchors(root, selection);
    }

    const anchorElement =
      selection?.anchorNode?.nodeType === 1
        ? (selection.anchorNode as Element)
        : selection?.anchorNode?.parentElement;

    if (root && anchorElement?.closest("figcaption[data-rte-image-caption]")) {
      selectionRef.current = null;
      setToolbarPosition(null);
      setLinkAction(null);
      return;
    }

    if (
      root &&
      !disabled &&
      selection?.rangeCount &&
      selection.isCollapsed &&
      root.contains(selection.anchorNode) &&
      root.contains(root.ownerDocument.activeElement)
    ) {
      const range = selection.getRangeAt(0);
      const node = range.startContainer;
      const element =
        node.nodeType === 1 ? (node as Element) : node.parentElement;

      const anchor = element?.closest("a");
      const href = anchor?.getAttribute("href");
      if (anchor && root.contains(anchor) && href && safeLinkUrl(href)) {
        let rect = range.getBoundingClientRect();
        if (!rect.width && !rect.height) rect = anchor.getBoundingClientRect();
        const view = root.ownerDocument.defaultView!;
        const position = portalElement
          ? positionInPortalHost(rect, portalElement, view, rect.height + 6)
          : {
              top:
                rect.bottom -
                root.parentElement!.getBoundingClientRect().top +
                6,
              left:
                rect.left +
                rect.width / 2 -
                root.parentElement!.getBoundingClientRect().left,
            };

        setLinkAction({ href: anchor.href, ...position });
      } else setLinkAction(null);
    } else setLinkAction(null);

    if (
      !root ||
      disabled ||
      !selection?.rangeCount ||
      !root.contains(selection.anchorNode) ||
      (selection.isCollapsed &&
        (inline || !root.contains(root.ownerDocument.activeElement)))
    ) {
      if (
        !moreOpen &&
        !blockMenuOpen &&
        !listStyleOpen &&
        !codeLanguageOpen &&
        !imageOpen &&
        !contextMenuOpenRef.current &&
        !alignMenuOpen &&
        !linkOpen &&
        !openPicker &&
        !openFontMenu &&
        !toolbarRef.current?.contains(
          root?.ownerDocument.activeElement ?? null,
        ) &&
        !fixedToolbarRef.current?.contains(
          root?.ownerDocument.activeElement ?? null,
        )
      ) {
        setToolbarPosition(null);
        selectionRef.current = null;
        if (fixedToolbar) {
          setActive({});
          setSelectedTypes([]);
          setSelectedStyles({});
          setBlockType("p");
          setSelectedAlignments([]);
          setListStyle("");
        }
      }

      return;
    }

    const range = selection.getRangeAt(0);
    setCaretToolbar(range.collapsed);
    const walker = root.ownerDocument.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
    );

    const elements: Element[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!range.intersectsNode(node) || !node.length) continue;
      if (range.startContainer === node && range.startOffset === node.length) {
        continue;
      }

      if (range.endContainer === node && range.endOffset === 0) continue;

      if (node.parentElement) elements.push(node.parentElement);
    }

    const element =
      elements[0] ??
      (range.startContainer.nodeType === 1
        ? (range.startContainer as Element)
        : range.startContainer.parentElement);

    if (range.collapsed && element) elements.push(element);

    const contains = (selector: string) =>
      elements.some((item) => {
        const match = item.closest(selector);
        return !!match && root.contains(match);
      });

    const styles: Record<string, string[]> = {};
    for (const property of [
      "fontSize",
      "fontFamily",
      "fontWeight",
      "color",
      "backgroundColor",
      "letterSpacing",
      "textTransform",
      "lineHeight",
    ] as const) {
      styles[property] = elements.map((item) => {
        let node: HTMLElement | null = item as HTMLElement;
        while (node && node !== root) {
          if (node.style[property]) return node.style[property];

          node = node.parentElement;
        }

        return "inherit";
      });
    }

    setSelectedStyles(styles);

    setActive({
      bold: range.collapsed
        ? root.ownerDocument.queryCommandState("bold")
        : contains("b,strong") ||
          (styles.fontWeight?.some(
            (weight) => weight === "bold" || Number(weight) >= 600,
          ) ??
            false),
      italic: range.collapsed
        ? root.ownerDocument.queryCommandState("italic")
        : contains('i,em,[style*="font-style: italic"]'),
      underline: range.collapsed
        ? root.ownerDocument.queryCommandState("underline")
        : contains('u,[style*="text-decoration: underline"]'),
      code: elements.some(
        (item) => !!item.closest("code") && !item.closest("pre"),
      ),
      strikeThrough: range.collapsed
        ? root.ownerDocument.queryCommandState("strikeThrough")
        : contains('s,strike,del,[style*="line-through"]'),
      superscript: range.collapsed
        ? root.ownerDocument.queryCommandState("superscript")
        : contains("sup"),
      subscript: range.collapsed
        ? root.ownerDocument.queryCommandState("subscript")
        : contains("sub"),
      link: contains("a"),
      unorderedList: contains("ul"),
      orderedList: contains("ol"),
    });

    const typeOf = (item: Element | null | undefined) => {
      const list = item?.closest("li")?.parentElement;
      if (list && root.contains(list) && /^(UL|OL)$/.test(list.tagName)) {
        return list.tagName.toLowerCase();
      }

      const parent =
        item?.closest("blockquote,pre") ?? item?.closest("h1,h2,h3,h4,h5,h6,p");

      return parent && root.contains(parent)
        ? parent.tagName.toLowerCase()
        : "p";
    };

    setSelectedTypes(elements.map(typeOf));

    setBlockType(typeOf(element));
    const currentList = element?.closest("li")
      ?.parentElement as HTMLElement | null;

    selectedListRef.current =
      currentList &&
      root.contains(currentList) &&
      /^(UL|OL)$/.test(currentList.tagName)
        ? currentList
        : null;

    setListStyle(
      currentList?.style.listStyleType ||
        (currentList?.tagName === "OL" ? "decimal" : "disc"),
    );

    const alignmentOf = (item: Element) => {
      let node: HTMLElement | null = item as HTMLElement;
      while (node && node !== root) {
        if (node.style.textAlign) return node.style.textAlign;

        node = node.parentElement;
      }

      return "";
    };

    const alignments = elements
      .map(alignmentOf)
      .map((value) =>
        value === "start" ? "left" : value === "end" ? "right" : value,
      );

    setSelectedAlignments(alignments);
    setAlignment(alignments.find(Boolean) ?? "left");

    selectionRef.current = range.cloneRange();
    updateToolbarPosition();
  };

  return { restoreEditorSelection, saveSelection, updateToolbarPosition };
}
