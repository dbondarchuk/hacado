import type { RefObject } from "react";
import { useLayoutEffect, useRef } from "react";

export function useContextMenuPlacement(
  menuRef: RefObject<HTMLDivElement | null>,
  open: boolean,
  overflowItems: string[],
  editorRef: RefObject<HTMLElement | null>,
  selectionRef: RefObject<Range | null>,
  portalElement?: HTMLElement | null,
) {
  const initialAnchor = useRef<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) {
      initialAnchor.current = null;
      return;
    }

    let frame = 0;
    let observer: ResizeObserver | undefined;
    let view: (Window & typeof globalThis) | null = null;
    let mutations: MutationObserver | undefined;
    const sourceView = editorRef.current?.ownerDocument.defaultView;
    const getAnchor = (menu: HTMLElement) => {
      const root = editorRef.current;
      const range = selectionRef.current;
      if (!root || !range || !root.contains(range.commonAncestorContainer)) {
        return null;
      }

      let rect = range.getBoundingClientRect();
      if (!rect.width && !rect.height) {
        const node = range.startContainer;
        const element =
          node.nodeType === 1 ? (node as Element) : node.parentElement;

        rect = (element ?? root).getBoundingClientRect();
      }

      const frame = root.ownerDocument.defaultView?.frameElement;
      if (frame && menu.ownerDocument !== root.ownerDocument) {
        const frameRect = frame.getBoundingClientRect();
        const scaleX =
          frameRect.width / (frame as HTMLElement).offsetWidth || 1;

        const scaleY =
          frameRect.height / (frame as HTMLElement).offsetHeight || 1;

        return {
          left: frameRect.left + (frame.clientLeft + rect.left) * scaleX,
          top: frameRect.top + (frame.clientTop + rect.top) * scaleY,
        };
      }

      return { left: rect.left, top: rect.top };
    };

    const update = () => {
      const menu = menuRef.current;
      if (!menu) return;

      view = menu.ownerDocument.defaultView;
      if (!view) return;

      const rect = menu.getBoundingClientRect();
      const left = rect.left - (Number.parseFloat(menu.style.left) || 0);
      const anchor = getAnchor(menu);
      if (anchor && !initialAnchor.current) initialAnchor.current = anchor;
      const deltaX =
        anchor && initialAnchor.current
          ? anchor.left - initialAnchor.current.left
          : 0;

      const deltaY =
        anchor && initialAnchor.current
          ? anchor.top - initialAnchor.current.top
          : 0;

      const viewport = view.visualViewport;
      const min = (viewport?.offsetLeft ?? 0) + 8;
      const max = Math.max(
        min,
        (viewport?.offsetLeft ?? 0) +
          (viewport?.width ?? view.innerWidth) -
          8 -
          rect.width,
      );

      const offset = Math.max(min, Math.min(left + deltaX, max)) - left;
      menu.style.position = "relative";
      if (menu.style.left !== `${offset}px`) menu.style.left = `${offset}px`;
      if (menu.style.top !== `${deltaY}px`) menu.style.top = `${deltaY}px`;
      if (!observer && view.ResizeObserver) {
        observer = new view.ResizeObserver(update);
        observer.observe(menu);
        if (menu.parentElement) {
          mutations = new view.MutationObserver(update);
          mutations.observe(menu.parentElement, {
            attributes: true,
            attributeFilter: ["style"],
          });
        }

        view.addEventListener("resize", update);
        view.visualViewport?.addEventListener("resize", update);
        view.visualViewport?.addEventListener("scroll", update);
      }
    };

    const hostView =
      menuRef.current?.ownerDocument.defaultView ??
      portalElement?.ownerDocument.defaultView ??
      window;

    sourceView?.addEventListener("scroll", update, true);
    if (sourceView !== hostView) {
      hostView.addEventListener("scroll", update, true);
    }

    frame = hostView.requestAnimationFrame(() => {
      update();
      frame = hostView.requestAnimationFrame(update);
    });

    // Radix can reposition its portal after the toolbar's overflow layout settles.
    const settled = hostView.setTimeout(update, 200);
    return () => {
      hostView.cancelAnimationFrame(frame);
      hostView.clearTimeout(settled);
      observer?.disconnect();
      mutations?.disconnect();
      sourceView?.removeEventListener("scroll", update, true);
      if (sourceView !== hostView) {
        hostView.removeEventListener("scroll", update, true);
      }

      view?.removeEventListener("resize", update);
      view?.visualViewport?.removeEventListener("resize", update);
      view?.visualViewport?.removeEventListener("scroll", update);
    };
  }, [menuRef, open, overflowItems, editorRef, selectionRef, portalElement]);
}
