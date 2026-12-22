import type { RefObject } from "react";
import { useLayoutEffect } from "react";

export function useContextCaret(
  editorRef: RefObject<HTMLElement | null>,
  selectionRef: RefObject<Range | null>,
  open: boolean,
) {
  useLayoutEffect(() => {
    const root = editorRef.current;
    const document = root?.ownerDocument;
    const view = document?.defaultView;
    if (!open || !root || !document || !view) return;

    const caret = document.createElement("span");
    caret.dataset.rteContextCaret = "true";
    caret.setAttribute("aria-hidden", "true");
    Object.assign(caret.style, {
      position: "fixed",
      width: "1px",
      pointerEvents: "none",
      zIndex: "59",
      visibility: "hidden",
    });

    document.body.appendChild(caret);

    let frame = 0;
    const update = () => {
      frame = 0;
      const range = selectionRef.current;
      if (
        !range?.collapsed ||
        !root.contains(range.startContainer) ||
        (document.activeElement === root && document.hasFocus())
      ) {
        caret.style.visibility = "hidden";
        return;
      }

      const node = range.startContainer;
      const element =
        node.nodeType === 1 ? (node as Element) : node.parentElement;

      const style = view.getComputedStyle(element ?? root);
      const rect = range.getBoundingClientRect();
      const fallback = (element ?? root).getBoundingClientRect();
      const lineHeight =
        Number.parseFloat(style.lineHeight) ||
        Number.parseFloat(style.fontSize) * 1.2 ||
        16;

      const color =
        style.caretColor === "auto" || style.caretColor === "transparent"
          ? style.color
          : style.caretColor;

      caret.style.left = `${rect.height ? rect.left : fallback.left}px`;
      caret.style.top = `${rect.height ? rect.top : fallback.top}px`;
      caret.style.height = `${rect.height || lineHeight}px`;
      caret.style.backgroundColor = color;
      caret.style.visibility = "visible";
    };

    const schedule = () => {
      if (!frame) frame = view.requestAnimationFrame(update);
    };

    const observer = new view.MutationObserver(schedule);
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
    });

    document.addEventListener("selectionchange", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    view.addEventListener("focus", schedule);
    view.addEventListener("blur", schedule);
    view.addEventListener("scroll", schedule, true);
    view.addEventListener("resize", schedule);
    update();
    return () => {
      if (frame) view.cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      view.removeEventListener("focus", schedule);
      view.removeEventListener("blur", schedule);
      view.removeEventListener("scroll", schedule, true);
      view.removeEventListener("resize", schedule);
      caret.remove();
    };
  }, [editorRef, selectionRef, open]);
}
