import React, { useLayoutEffect, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  isCodeLanguageSupported,
  renderCodeSyntax,
} from "../../lib/code-syntax";
import { codeText } from "../../lib/code-text";

export type CodeBlockControl = {
  id: number;
  block: HTMLElement;
  top: number;
  left: number;
  width: number;
  language?: string;
};

export function useCodeOverlays(
  editorRef: React.RefObject<HTMLElement | null>,
  overlayRef: React.RefObject<HTMLDivElement | null>,
  inline: boolean,
) {
  const [codeBlocks, setCodeBlocks] = useState<CodeBlockControl[]>([]);
  useLayoutEffect(() => {
    const editor = editorRef.current;
    const container = overlayRef.current;
    const wrapper = editor?.parentElement;
    const view = editor?.ownerDocument.defaultView;
    if (inline || !editor || !container || !wrapper || !view) return;

    let frame = 0;
    let nextId = 0;
    const ids = new WeakMap<HTMLElement, number>();
    const cache = new WeakMap<
      HTMLElement,
      { text: string; language: string; html: string }
    >();

    const showCode = (code: HTMLElement) => {
      if (code.dataset.rteSyntaxHidden !== "true") return;

      code.style.removeProperty("color");
      code.style.removeProperty("caret-color");
      delete code.dataset.rteSyntaxHidden;
    };

    const update = () => {
      frame = 0;
      const wrapperRect = wrapper.getBoundingClientRect();
      const scaleX = wrapper.offsetWidth
        ? wrapperRect.width / wrapper.offsetWidth
        : 1;

      const scaleY = wrapper.offsetHeight
        ? wrapperRect.height / wrapper.offsetHeight
        : 1;

      const fragment = editor.ownerDocument.createDocumentFragment();
      const highlighted = new Map<HTMLElement, string>();
      const overlays = new Map<HTMLElement, HTMLElement>();
      const controls: CodeBlockControl[] = [];
      for (const block of editor.querySelectorAll<HTMLElement>(
        "pre[data-rte-code-block], pre[data-code-language]",
      )) {
        const language = block.dataset.codeLanguage;
        const rect = block.getBoundingClientRect();
        let id = ids.get(block);
        if (id === undefined) {
          id = nextId++;
          ids.set(block, id);
        }

        controls.push({
          id,
          block,
          language,
          top: (rect.top - wrapperRect.top) / (scaleY || 1),
          left: (rect.left - wrapperRect.left) / (scaleX || 1),
          width: rect.width / (scaleX || 1),
        });

        if (!isCodeLanguageSupported(language)) continue;

        const computed = view.getComputedStyle(block);
        const code = block.querySelector<HTMLElement>(":scope > code");
        if (!code) continue;

        const overlay = editor.ownerDocument.createElement("div");
        overlay.dataset.rteCodeOverlay = "true";
        Object.assign(overlay.style, {
          position: "absolute",
          top: `${(rect.top - wrapperRect.top) / (scaleY || 1)}px`,
          left: `${(rect.left - wrapperRect.left) / (scaleX || 1)}px`,
          width: `${rect.width / (scaleX || 1)}px`,
          height: `${rect.height / (scaleY || 1)}px`,
          overflow: "hidden",
          boxSizing: "border-box",
          padding: computed.padding,
          border: computed.border,
          borderColor: "transparent",
          fontFamily: computed.fontFamily,
          fontSize: computed.fontSize,
          fontWeight: computed.fontWeight,
          fontStyle: computed.fontStyle,
          lineHeight: computed.lineHeight,
          letterSpacing: computed.letterSpacing,
          wordSpacing: computed.wordSpacing,
          tabSize: computed.tabSize,
          textAlign: computed.textAlign,
          textTransform: computed.textTransform,
          direction: computed.direction,
          color: computed.color,
          whiteSpace: computed.whiteSpace,
          overflowWrap: computed.overflowWrap,
          pointerEvents: "none",
          userSelect: "none",
        });

        const text = codeText(block);
        let cached = cache.get(block);
        if (!cached || cached.text !== text || cached.language !== language) {
          try {
            cached = {
              text,
              language: language!,
              html: renderToStaticMarkup(
                React.createElement(
                  React.Fragment,
                  null,
                  renderCodeSyntax(text, language),
                ),
              ),
            };
          } catch {
            continue;
          }

          cache.set(block, cached);
        }

        overlay.innerHTML = cached.html;
        fragment.appendChild(overlay);
        overlays.set(block, overlay);
        highlighted.set(code, computed.color);
      }

      container.replaceChildren(fragment);
      for (const [block, overlay] of overlays) {
        overlay.scrollLeft = block.scrollLeft;
      }

      setCodeBlocks((previous) =>
        previous.length === controls.length &&
        previous.every((item, index) => {
          const next = controls[index];
          return (
            item.block === next.block &&
            item.top === next.top &&
            item.left === next.left &&
            item.width === next.width &&
            item.language === next.language
          );
        })
          ? previous
          : controls,
      );

      for (const code of editor.querySelectorAll<HTMLElement>(
        "code[data-rte-syntax-hidden]",
      )) {
        if (!highlighted.has(code)) showCode(code);
      }

      for (const [code, color] of highlighted) {
        if (code.style.color !== "transparent") {
          code.style.color = "transparent";
        }

        if (code.style.caretColor !== color) code.style.caretColor = color;
        code.dataset.rteSyntaxHidden = "true";
      }
    };

    const schedule = () => {
      if (!frame) frame = view.requestAnimationFrame(update);
    };

    const mutations = new view.MutationObserver(schedule);
    mutations.observe(editor, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["style", "data-code-language"],
    });

    const ancestorChanges = new view.MutationObserver(schedule);
    for (
      let parent: HTMLElement | null = wrapper;
      parent;
      parent = parent.parentElement
    ) {
      ancestorChanges.observe(parent, {
        attributes: true,
        attributeFilter: ["class", "style"],
      });
    }

    const resize = view.ResizeObserver
      ? new view.ResizeObserver(schedule)
      : null;

    resize?.observe(editor);
    view.addEventListener("resize", schedule);
    view.addEventListener("scroll", schedule, true);
    update();
    return () => {
      if (frame) view.cancelAnimationFrame(frame);
      mutations.disconnect();
      ancestorChanges.disconnect();
      resize?.disconnect();
      view.removeEventListener("resize", schedule);
      view.removeEventListener("scroll", schedule, true);
      container.replaceChildren();
      for (const code of editor.querySelectorAll<HTMLElement>(
        "code[data-rte-syntax-hidden]",
      )) {
        showCode(code);
      }
    };
  }, [editorRef, overlayRef, inline]);

  return codeBlocks;
}
