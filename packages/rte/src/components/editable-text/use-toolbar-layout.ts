import type React from "react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { toolbarLayoutGroups } from "../../lib/toolbar-feature-layout";
import {
  avoidFixedToolbar,
  clampToolbarOffset,
  fitToolbarItems,
} from "../../lib/toolbar-layout";

type ToolbarLayoutOptions = {
  toolbarPosition: { top: number; left: number } | null;
  fixedToolbar: boolean;
  avoidToolbarRef?: React.RefObject<HTMLElement | null>;
  inline: boolean;
  variant: "full" | "markdown";
  markdownTableCell: boolean;
  blockType: string;
  caretToolbar: boolean;
  contextMenuOpen: boolean;
  openFontMenu: "size" | "family" | "weight" | null;
  openPicker: "color" | "backgroundColor" | null;
  blockMenuOpen: boolean;
  listStyleOpen: boolean;
  alignMenuOpen: boolean;
  linkOpen: boolean;
  moreOpen: boolean;
  commitFontSizeRef: React.RefObject<() => void>;
  setOpenFontMenu: React.Dispatch<
    React.SetStateAction<"size" | "family" | "weight" | null>
  >;
  setOpenPicker: React.Dispatch<
    React.SetStateAction<"color" | "backgroundColor" | null>
  >;
  setBlockMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setListStyleOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setAlignMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setLinkOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setMoreOpen: React.Dispatch<React.SetStateAction<boolean>>;
  restoreEditorSelection: () => void;
  portalElement?: HTMLElement | null;
  ref: React.RefObject<HTMLElement | null>;
  selectionRef: React.RefObject<Range | null>;
  selectedStyles: Record<string, string[]>;
};

export function useToolbarLayout({
  toolbarPosition,
  fixedToolbar,
  avoidToolbarRef,
  inline,
  variant,
  markdownTableCell,
  blockType,
  caretToolbar,
  contextMenuOpen,
  openFontMenu,
  openPicker,
  blockMenuOpen,
  listStyleOpen,
  alignMenuOpen,
  linkOpen,
  commitFontSizeRef,
  setOpenFontMenu,
  setOpenPicker,
  setBlockMenuOpen,
  setListStyleOpen,
  setAlignMenuOpen,
  setLinkOpen,
  moreOpen,
  setMoreOpen,
  restoreEditorSelection,
  portalElement,
  ref,
  selectionRef,
  selectedStyles,
}: ToolbarLayoutOptions) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const lastToolbarNode = useRef<HTMLDivElement | null>(null);
  const [toolbarNode, setToolbarNode] = useState<HTMLDivElement | null>(null);
  const setToolbarRef = useCallback((node: HTMLDivElement | null) => {
    toolbarRef.current = node;
    if (node) {
      if (lastToolbarNode.current !== node) {
        lastToolbarNode.current = node;
        setToolbarNode(node);
      }
    } else {
      queueMicrotask(() => {
        if (!toolbarRef.current && lastToolbarNode.current) {
          lastToolbarNode.current = null;
          setToolbarNode(null);
        }
      });
    }
  }, []);

  const toolbarGroupRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const toolbarItemRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const toolbarItemWidths = useRef<Record<string, number>>({});
  const toolbarGroupWidths = useRef<
    Record<string, { gap: number; separator: number }>
  >({});

  const moreGroupRef = useRef<HTMLDivElement>(null);
  const [overflowItems, setOverflowItems] = useState<string[]>([]);
  const [toolbarOffset, setToolbarOffset] = useState(0);
  const [toolbarOffsetY, setToolbarOffsetY] = useState(0);
  useLayoutEffect(() => {
    const toolbar = toolbarRef.current;
    const surface = toolbar?.firstElementChild as HTMLElement | null;
    const more = moreGroupRef.current;
    const view = toolbar?.ownerDocument.defaultView;
    if (
      !toolbar ||
      !surface ||
      !more ||
      !view ||
      (!toolbarPosition && !fixedToolbar)
    ) {
      return;
    }

    const groups = toolbarLayoutGroups({
      inline,
      blockType,
      caretToolbar,
      variant,
      markdownTableCell,
    });

    const measure = () => {
      const surfaceStyle = view.getComputedStyle(surface);
      const number = (value: string) => Number.parseFloat(value) || 0;
      const outerGap = number(surfaceStyle.columnGap);
      const baseWidth =
        more.getBoundingClientRect().width +
        number(surfaceStyle.paddingLeft) +
        number(surfaceStyle.paddingRight) +
        number(surfaceStyle.borderLeftWidth) +
        number(surfaceStyle.borderRightWidth);

      const viewport = view.visualViewport;
      const viewportWidth = viewport?.width ?? view.innerWidth;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const available = Math.max(
        0,
        fixedToolbar
          ? Math.min(
              viewportWidth - 16,
              toolbar.parentElement?.getBoundingClientRect().width ??
                viewportWidth - 16,
            )
          : viewportWidth - 16,
      );

      for (const group of groups) {
        const groupElement = toolbarGroupRefs.current[group.key];
        if (groupElement) {
          const content = groupElement.firstElementChild as HTMLElement | null;
          const separator = groupElement.children[1] as HTMLElement | undefined;
          const separatorStyle = separator && view.getComputedStyle(separator);
          toolbarGroupWidths.current[group.key] = {
            gap: content ? number(view.getComputedStyle(content).columnGap) : 0,
            separator: separator
              ? separator.getBoundingClientRect().width +
                number(separatorStyle?.marginLeft ?? "") +
                number(separatorStyle?.marginRight ?? "")
              : 0,
          };
        }

        for (const key of group.items) {
          const item = toolbarItemRefs.current[key];
          if (item) {
            toolbarItemWidths.current[key] = item.getBoundingClientRect().width;
          }
        }
      }

      const { hidden, width } = fitToolbarItems(
        groups.map((group) => ({
          ...(toolbarGroupWidths.current[group.key] ?? {
            gap: 2,
            separator: 12,
          }),
          items: group.items.map((key) => ({
            key,
            width: toolbarItemWidths.current[key],
          })),
        })),
        baseWidth,
        outerGap,
        available,
      );

      const changed =
        hidden.length !== overflowItems.length ||
        hidden.some((key, index) => key !== overflowItems[index]);

      if (changed) {
        const moved = (key: string) =>
          hidden.includes(key) !== overflowItems.includes(key);

        const fontMoved =
          !!openFontMenu &&
          moved(
            { size: "fontSize", family: "fontFamily", weight: "fontWeight" }[
              openFontMenu
            ],
          );

        const pickerMoved =
          !!openPicker &&
          moved(openPicker === "color" ? "textColor" : "highlightColor");

        const blockMoved = blockMenuOpen && moved("paragraph");
        const styleMoved = listStyleOpen && moved("listStyle");

        const alignmentMoved = alignMenuOpen && moved("alignment");
        const linkMoved = linkOpen && moved("link");
        if (fontMoved) {
          if (openFontMenu === "size") commitFontSizeRef.current();
          setOpenFontMenu(null);
        }

        if (pickerMoved) setOpenPicker(null);
        if (blockMoved) setBlockMenuOpen(false);
        if (styleMoved) setListStyleOpen(false);
        if (alignmentMoved) setAlignMenuOpen(false);
        if (linkMoved) setLinkOpen(false);
        if (
          fontMoved ||
          pickerMoved ||
          blockMoved ||
          styleMoved ||
          alignmentMoved ||
          linkMoved
        ) {
          if (moreOpen) setMoreOpen(false);
          restoreEditorSelection();
        }

        setOverflowItems(hidden);
      }

      const container = portalElement ?? ref.current?.parentElement;
      if (container && toolbarPosition && !fixedToolbar) {
        const containerRect = container.getBoundingClientRect();
        const toolbarRect = toolbar.getBoundingClientRect();
        const center = avoidToolbarRef?.current
          ? toolbarRect.left + toolbarRect.width / 2 - toolbarOffset
          : containerRect.left + toolbarPosition.left;

        const nextOffset = clampToolbarOffset(
          center,
          width,
          viewportLeft,
          viewportWidth,
        );

        setToolbarOffset((previous) =>
          Math.abs(previous - nextOffset) < 0.5 ? previous : nextOffset,
        );

        const height = toolbarRect.height;
        const anchorY = avoidToolbarRef?.current
          ? toolbarRect.top + height - toolbarOffsetY
          : containerRect.top + toolbarPosition.top;

        const viewportTop = viewport?.offsetTop ?? 0;
        const viewportHeight = viewport?.height ?? view.innerHeight;
        const minTop = viewportTop + 8;
        const maxTop = Math.max(
          minTop,
          viewportTop + viewportHeight - 8 - height,
        );

        let desiredTop = anchorY - height;
        if (desiredTop < minTop) {
          const selectionHeight =
            selectionRef.current?.getBoundingClientRect().height ?? 0;

          desiredTop = anchorY + 16 + selectionHeight;
        }

        desiredTop = avoidFixedToolbar({
          top: desiredTop,
          left: center + nextOffset - width / 2,
          width,
          height,
          belowTop:
            anchorY +
            16 +
            (selectionRef.current?.getBoundingClientRect().height ?? 0),
          minTop,
          maxTop,
          fixed: avoidToolbarRef?.current?.getBoundingClientRect(),
        });

        const nextOffsetY =
          Math.max(minTop, Math.min(desiredTop, maxTop)) - (anchorY - height);

        setToolbarOffsetY((previous) =>
          Math.abs(previous - nextOffsetY) < 0.5 ? previous : nextOffsetY,
        );
      }
    };

    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);

    observer?.observe(surface);
    if (fixedToolbar && toolbar.parentElement) {
      observer?.observe(toolbar.parentElement);
    }

    observer?.observe(more);
    Object.values(toolbarItemRefs.current).forEach((item) => {
      if (item) observer?.observe(item);
    });

    view.addEventListener("resize", measure);
    view.visualViewport?.addEventListener("resize", measure);
    view.visualViewport?.addEventListener("scroll", measure);
    return () => {
      observer?.disconnect();
      view.removeEventListener("resize", measure);
      view.visualViewport?.removeEventListener("resize", measure);
      view.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [
    toolbarPosition,
    fixedToolbar,
    avoidToolbarRef,
    toolbarNode,
    inline,
    variant,
    markdownTableCell,
    caretToolbar,
    contextMenuOpen,
    blockType,
    overflowItems,
    selectedStyles,
    toolbarOffset,
    toolbarOffsetY,
    portalElement,
    openFontMenu,
    openPicker,
    blockMenuOpen,
    listStyleOpen,
    alignMenuOpen,
    linkOpen,
    moreOpen,
  ]);

  return {
    toolbarRef,
    setToolbarRef,
    toolbarGroupRefs,
    toolbarItemRefs,
    moreGroupRef,
    overflowItems,
    toolbarOffset,
    toolbarOffsetY,
  };
}
