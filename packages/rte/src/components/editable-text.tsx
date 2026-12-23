"use client";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@hacado/ui/context-menu";
import React from "react";
import { createPortal } from "react-dom";
import { codeText } from "../lib/code-text";
import { bodyTextToMarkdown, markdownToBodyText } from "../lib/markdown";
import { CodeBlockActions } from "./code-block-actions";
import {
  exitCodeBlock,
  exitCodeBlockAtEnd,
  isAtCodeBlockEnd,
  normalizeTrailingCodeBreak,
} from "./editable-text/code-block";
import { BLOCK_TAGS } from "./editable-text/dom-parser";
import { ImageActions } from "./editable-text/image-actions";
import {
  normalizeTypingAnchors,
  preserveTypingAnchorCaret,
  typingAnchorForRange,
} from "./editable-text/inline-commands";
import { TableFloatingToolbar } from "./editable-text/table-floating-toolbar";
import { resizeTable, tableTab } from "./editable-text/table-interaction";
import { TableResizeHandles } from "./editable-text/table-resize-handles";
import { VariableAutocomplete } from "./variable-autocomplete";

import { EditableToolbar } from "./editable-text/editable-toolbar";
import { LinkAction } from "./editable-text/link-action";
import { useContextCaret } from "./editable-text/use-context-caret";
import { useContextMenuPlacement } from "./editable-text/use-context-menu-placement";
import type { EditableTextProps } from "./editable-text/use-editable-text-controller";
import { useEditableTextController } from "./editable-text/use-editable-text-controller";

export const EditableText = Object.assign(
  React.forwardRef<HTMLElement, EditableTextProps>(
    function EditableText(props, forwardedRef) {
      const editor = useEditableTextController(props);
      const {
        toolbarPosition,
        portalElement,
        className,
        style,
        variant,
        linkAction,
        variablePopup,
        variables,
        ref,
        codeOverlayRef,
        codeControlsRef,
        codeBlocks,
        openCodeLanguageId,
        setOpenCodeLanguageId,
        changeCodeLanguage,
        popupId,
        setVariablePopup,
        variableRangeRef,
        emit,
        editorRef,
        id,
        onClick,
        selectImage,
        selectedImage,
        setSelectedImage,
        uploadImages,
        imageAssetOpen,
        pageSelectorOpen,
        onBlur,
        disabled,
        fixedToolbar,
        activateToolbar,
        fixedToolbarLayout,
        placeholder,
        empty,
        initial,
        detectVariable,
        paste,
        copyCode,
        saveSelection,
        inline,
        selectionRef,
        command,
        toggleInlineCode,
        caretToolbar,
        contextMenuOpenRef,
        contextMenuRef,
        contextMenuCloseRef,
        contextMenuOpen,
        overflowItems,
        setContextMenuOpen,
      } = editor;

      useContextMenuPlacement(
        contextMenuRef,
        contextMenuOpen,
        fixedToolbar && contextMenuOpen
          ? fixedToolbarLayout.overflowItems
          : overflowItems,
        ref,
        selectionRef,
        portalElement,
      );

      useContextCaret(ref, selectionRef, contextMenuOpen);

      const assignEditorRef = React.useCallback(
        (element: HTMLDivElement | HTMLSpanElement | null) => {
          ref.current = element;
          if (typeof forwardedRef === "function") forwardedRef(element);
          else if (forwardedRef) forwardedRef.current = element;

          if (typeof editorRef === "function") editorRef(element);
          else if (editorRef && "current" in editorRef) {
            editorRef.current = element;
          }
        },
        [ref, forwardedRef, editorRef],
      );

      const Component = inline ? "span" : "div";
      const Wrapper = inline ? "span" : "div";
      const focusFixedToolbarSelection = () => {
        const root = ref.current;
        if (!root) return;

        let range = selectionRef.current;
        if (!range || !root.contains(range.commonAncestorContainer)) {
          range = root.ownerDocument.createRange();
          range.selectNodeContents(root);
          range.collapse(false);
        }

        root.focus({ preventScroll: true });
        const selection = root.ownerDocument.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        saveSelection();
      };

      return (
        <Wrapper
          style={{
            position: "relative",
            ...(inline && empty ? { display: "inline-grid" } : {}),
          }}
        >
          {fixedToolbar && !disabled && (
            <div
              data-rte-fixed-toolbar="true"
              className="sticky top-0.5 left-0 z-40 mx-auto w-[calc(100%-4px)] min-w-0 max-w-full"
              onPointerDownCapture={(event) => {
                if (!event.currentTarget.contains(event.target as Node)) return;

                activateToolbar("fixed");
                const root = ref.current;
                const range = selectionRef.current;
                if (
                  !root ||
                  !(event.target as Element).closest("button") ||
                  (range && root.contains(range.commonAncestorContainer))
                ) {
                  return;
                }

                focusFixedToolbarSelection();
              }}
              onFocusCapture={(event) => {
                if (event.currentTarget.contains(event.target as Node)) {
                  activateToolbar("fixed");
                }
              }}
              onClickCapture={(event) => {
                if (
                  event.detail === 0 &&
                  event.currentTarget.contains(event.target as Node) &&
                  (event.target as Element).closest("button") &&
                  ref.current &&
                  !ref.current.contains(ref.current.ownerDocument.activeElement)
                ) {
                  focusFixedToolbarSelection();
                }
              }}
            >
              <EditableToolbar editor={editor} fixed />
            </div>
          )}
          {!disabled &&
            toolbarPosition &&
            !caretToolbar &&
            (portalElement ? (
              createPortal(
                <div
                  data-rte-floating-toolbar="true"
                  className="pointer-events-auto"
                  onPointerDownCapture={() => activateToolbar("floating")}
                  onFocusCapture={() => activateToolbar("floating")}
                >
                  <EditableToolbar editor={editor} />
                </div>,
                portalElement,
              )
            ) : (
              <div
                data-rte-floating-toolbar="true"
                onPointerDownCapture={() => activateToolbar("floating")}
                onFocusCapture={() => activateToolbar("floating")}
              >
                <EditableToolbar editor={editor} />
              </div>
            ))}
          {linkAction &&
            (portalElement ? (
              createPortal(<LinkAction editor={editor} />, portalElement)
            ) : (
              <LinkAction editor={editor} />
            ))}
          {variablePopup &&
            variables &&
            ref.current &&
            createPortal(
              <VariableAutocomplete
                position={variablePopup}
                query={variablePopup.query}
                variables={variables}
                documentElement={ref.current.ownerDocument}
                onClose={() => setVariablePopup(null)}
                onSelect={(value) => {
                  const root = ref.current;
                  const range = variableRangeRef.current;
                  if (
                    !root ||
                    !range ||
                    !root.contains(range.commonAncestorContainer)
                  ) {
                    return;
                  }

                  range.deleteContents();
                  const text = root.ownerDocument.createTextNode(
                    `{{${value}}}`,
                  );

                  range.insertNode(text);
                  range.setStartAfter(text);
                  range.collapse(true);
                  const selection = root.ownerDocument.getSelection();
                  selection?.removeAllRanges();
                  selection?.addRange(range);
                  root.focus();
                  setVariablePopup(null);
                  emit();
                }}
              />,
              portalElement ?? ref.current.ownerDocument.body,
            )}
          {!inline && !disabled && variant !== "markdown" && (
            <TableResizeHandles editor={editor} />
          )}
          {empty && !disabled && placeholder && (
            <span
              aria-hidden="true"
              style={{
                ...(inline
                  ? { gridArea: "1 / 1" }
                  : {
                      position: "absolute",
                      top: fixedToolbar
                        ? (fixedToolbarLayout.toolbarRef.current?.parentElement
                            ?.offsetHeight ?? 0)
                        : 0,
                      left: 0,
                    }),
                opacity: 0.5,
                pointerEvents: "none",
                userSelect: "none",
              }}
            >
              {placeholder}
            </span>
          )}
          <ContextMenu
            modal={false}
            onOpenChange={(open) => {
              contextMenuOpenRef.current = open;
              setContextMenuOpen(open);
            }}
          >
            <ContextMenuTrigger
              asChild
              disabled={inline || disabled || !caretToolbar}
            >
              <Component
                ref={assignEditorRef}
                id={id}
                onClick={(event) => {
                  const target = event.target as Element;
                  const image = target.closest<HTMLElement>(
                    "figure[data-rte-image]",
                  );

                  if (
                    !inline &&
                    !disabled &&
                    image &&
                    ref.current?.contains(image)
                  ) {
                    selectImage(image);
                    ref.current.focus({ preventScroll: true });
                  }

                  if (target.closest?.("a")) event.preventDefault();
                  onClick?.(event);
                }}
                onAuxClick={(event) => {
                  if ((event.target as Element).closest?.("a")) {
                    event.preventDefault();
                  }
                }}
                onBlur={onBlur}
                onContextMenu={(event) => {
                  if (
                    (event.target as Element).closest("figure[data-rte-image]")
                  ) {
                    event.preventDefault();
                    return;
                  }

                  const root = ref.current;
                  const selection = root?.ownerDocument.getSelection();
                  if (
                    !root ||
                    !selection ||
                    (!selection.isCollapsed &&
                      root.contains(selection.anchorNode)) ||
                    inline ||
                    disabled ||
                    !caretToolbar
                  ) {
                    return;
                  }

                  const document = root.ownerDocument;
                  activateToolbar("floating");
                  const range = document.caretRangeFromPoint?.(
                    event.clientX,
                    event.clientY,
                  );

                  const position =
                    !range &&
                    document.caretPositionFromPoint?.(
                      event.clientX,
                      event.clientY,
                    );

                  let caret =
                    range ?? (position ? document.createRange() : null);

                  if (caret && position && !range) {
                    caret.setStart(position.offsetNode, position.offset);
                  }

                  caret = preserveTypingAnchorCaret(
                    root,
                    selectionRef.current,
                    caret,
                  );

                  if (caret && root.contains(caret.startContainer)) {
                    caret.collapse(true);
                    root.focus({ preventScroll: true });
                    selection.removeAllRanges();
                    selection.addRange(caret);
                    saveSelection();
                  }

                  contextMenuOpenRef.current = true;
                  const frame = root.ownerDocument.defaultView?.frameElement;
                  if (
                    portalElement &&
                    frame &&
                    portalElement.ownerDocument !== root.ownerDocument
                  ) {
                    const rect = frame.getBoundingClientRect();
                    const scaleX =
                      rect.width / (frame as HTMLElement).offsetWidth || 1;

                    const scaleY =
                      rect.height / (frame as HTMLElement).offsetHeight || 1;

                    const x =
                      rect.left + (frame.clientLeft + event.clientX) * scaleX;

                    const y =
                      rect.top + (frame.clientTop + event.clientY) * scaleY;

                    Object.defineProperties(event, {
                      clientX: { value: x },
                      clientY: { value: y },
                    });
                  }
                }}
                aria-disabled={disabled || undefined}
                aria-describedby={props["aria-describedby"]}
                aria-labelledby={props["aria-labelledby"]}
                aria-label={props["aria-label"]}
                aria-invalid={props["aria-invalid"]}
                aria-multiline={!inline || undefined}
                aria-placeholder={placeholder || undefined}
                role="textbox"
                data-placeholder={placeholder}
                className={className}
                style={{
                  ...style,
                  outline: "none",
                  minHeight: "1em",
                  ...(empty
                    ? {
                        ...(inline
                          ? {
                              display: "inline-block",
                              minWidth: "1ch",
                              gridArea: "1 / 1",
                            }
                          : {}),
                      }
                    : {}),
                }}
                contentEditable={!disabled}
                suppressContentEditableWarning
                dangerouslySetInnerHTML={{ __html: initial.current }}
                onPointerDown={(event) => {
                  if (
                    event.button === 2 &&
                    typingAnchorForRange(ref.current, selectionRef.current)
                  ) {
                    event.preventDefault();
                  }

                  if (!inline && !disabled) resizeTable(event, emit);
                }}
                onInput={(event) => {
                  if (contextMenuOpenRef.current) {
                    contextMenuCloseRef.current?.click();
                  }

                  if ((event.nativeEvent as InputEvent).isComposing) return;

                  if (ref.current) normalizeTypingAnchors(ref.current);
                  emit();
                  detectVariable();
                }}
                onCompositionEnd={() => {
                  if (ref.current) normalizeTypingAnchors(ref.current);
                  emit();
                  detectVariable();
                }}
                onPaste={paste}
                onDragOver={(event) => {
                  if (
                    Array.from(event.dataTransfer.items).some(
                      (item) =>
                        item.kind === "file" &&
                        (!item.type || item.type.startsWith("image/")),
                    )
                  ) {
                    event.preventDefault();
                  }
                }}
                onDrop={(event) => {
                  const files = Array.from(event.dataTransfer.files).filter(
                    (file) => file.type.startsWith("image/"),
                  );

                  if (!files.length) return;

                  event.preventDefault();
                  event.stopPropagation();
                  if (inline) return;

                  const root = ref.current;
                  const range = root?.ownerDocument.caretRangeFromPoint?.(
                    event.clientX,
                    event.clientY,
                  );

                  const position =
                    !range &&
                    root?.ownerDocument.caretPositionFromPoint?.(
                      event.clientX,
                      event.clientY,
                    );

                  const caret =
                    range ?? (position && root?.ownerDocument.createRange());

                  if (caret && position && !range) {
                    caret.setStart(position.offsetNode, position.offset);
                  }

                  if (
                    root &&
                    caret &&
                    root.contains(caret.commonAncestorContainer)
                  ) {
                    selectionRef.current = caret.cloneRange();
                    const selection = root.ownerDocument.getSelection();
                    selection?.removeAllRanges();
                    selection?.addRange(caret);
                  }

                  uploadImages(files);
                }}
                onCopy={(event) => copyCode(event)}
                onCut={(event) => copyCode(event, true)}
                onMouseUp={(event) => {
                  if (
                    !(event.target as Element).closest("figure[data-rte-image]")
                  ) {
                    saveSelection();
                  }
                }}
                onKeyUp={saveSelection}
                onKeyDown={(event) => {
                  if (
                    (event.key === "Backspace" || event.key === "Delete") &&
                    !event.altKey &&
                    !event.ctrlKey &&
                    !event.metaKey &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing &&
                    selectedImage &&
                    ref.current?.contains(selectedImage)
                  ) {
                    event.preventDefault();
                    const root = ref.current;
                    const range = root.ownerDocument.createRange();
                    range.setStartBefore(selectedImage);
                    range.collapse(true);
                    selectedImage.remove();
                    const selection = root.ownerDocument.getSelection();
                    selection?.removeAllRanges();
                    selection?.addRange(range);
                    selectionRef.current = range.cloneRange();
                    setSelectedImage(null);
                    emit();
                    return;
                  }

                  if (
                    selectedImage &&
                    (event.key.startsWith("Arrow") ||
                      event.key === "Home" ||
                      event.key === "End" ||
                      (event.key.length === 1 &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.altKey))
                  ) {
                    setSelectedImage(null);
                  }

                  if (
                    variant === "markdown" &&
                    event.key === "Enter" &&
                    !event.nativeEvent.isComposing
                  ) {
                    const anchor =
                      ref.current?.ownerDocument.getSelection()?.anchorNode;

                    const element =
                      anchor?.nodeType === 1
                        ? (anchor as Element)
                        : anchor?.parentElement;

                    const cell = element?.closest("td,th");
                    if (cell && ref.current?.contains(cell)) {
                      event.preventDefault();
                      return;
                    }
                  }

                  if (
                    variant === "markdown" &&
                    (event.metaKey || event.ctrlKey) &&
                    !event.altKey &&
                    event.key.toLowerCase() === "u"
                  ) {
                    event.preventDefault();
                    return;
                  }

                  if (!inline && tableTab(event, emit)) return;

                  if (
                    (event.ctrlKey || event.metaKey) &&
                    !event.altKey &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing &&
                    event.key.toLowerCase() === "e"
                  ) {
                    const root = ref.current;
                    const selection = root?.ownerDocument.getSelection();
                    if (
                      root &&
                      selection?.rangeCount &&
                      !selection.isCollapsed &&
                      root.contains(
                        selection.getRangeAt(0).commonAncestorContainer,
                      )
                    ) {
                      event.preventDefault();
                      event.stopPropagation();
                      if (!event.repeat) {
                        selectionRef.current = selection
                          .getRangeAt(0)
                          .cloneRange();

                        toggleInlineCode();
                      }
                    }

                    return;
                  }

                  if (
                    !inline &&
                    event.key === "Backspace" &&
                    !event.altKey &&
                    !event.ctrlKey &&
                    !event.metaKey &&
                    !event.shiftKey
                  ) {
                    const root = ref.current;
                    const selection = root?.ownerDocument.getSelection();
                    if (
                      root &&
                      selection?.rangeCount &&
                      selection.isCollapsed
                    ) {
                      const range = selection.getRangeAt(0);
                      const node = range.startContainer;
                      const element =
                        node.nodeType === 1
                          ? (node as Element)
                          : node.parentElement;

                      const code = element?.closest<HTMLElement>(
                        "pre[data-rte-code-block]",
                      );

                      if (code && root.contains(code)) {
                        const restored = exitCodeBlock(code, range);
                        if (restored) {
                          event.preventDefault();
                          root.focus();
                          selection.removeAllRanges();
                          selection.addRange(restored);
                          selectionRef.current = restored.cloneRange();
                          emit();
                          saveSelection();
                          return;
                        }
                      }

                      const item = element?.closest("li");
                      const list = item?.parentElement;
                      if (
                        item &&
                        list &&
                        root.contains(list) &&
                        /^(UL|OL)$/.test(list.tagName)
                      ) {
                        const before = root.ownerDocument.createRange();
                        before.selectNodeContents(item);
                        before.setEnd(range.startContainer, range.startOffset);
                        const fragment = before.cloneContents();
                        if (
                          !fragment.textContent &&
                          !fragment.querySelector("br,hr,img")
                        ) {
                          event.preventDefault();
                          selectionRef.current = range.cloneRange();
                          if (list.parentElement?.tagName === "LI") {
                            command("outdent");
                          } else {
                            root.ownerDocument.execCommand(
                              list.tagName === "UL"
                                ? "insertUnorderedList"
                                : "insertOrderedList",
                            );

                            emit();
                          }
                        }
                      } else {
                        const quote = element?.closest("blockquote");
                        if (quote && root.contains(quote)) {
                          let block = element;
                          while (
                            block &&
                            block.parentElement !== quote &&
                            block !== quote
                          ) {
                            block = block.parentElement;
                          }

                          const line =
                            block &&
                            block !== quote &&
                            BLOCK_TAGS.has(block.tagName)
                              ? block
                              : quote;

                          const before = root.ownerDocument.createRange();
                          before.selectNodeContents(line);
                          before.setEnd(
                            range.startContainer,
                            range.startOffset,
                          );

                          const fragment = before.cloneContents();
                          if (
                            !fragment.textContent &&
                            !fragment.querySelector("br,hr,img")
                          ) {
                            event.preventDefault();
                            let start = range.startContainer;
                            const offset = range.startOffset;
                            if (line === quote) {
                              const paragraph =
                                root.ownerDocument.createElement("p");

                              while (quote.firstChild) {
                                paragraph.appendChild(quote.firstChild);
                              }

                              quote.replaceWith(paragraph);
                              if (start === quote) start = paragraph;
                            } else {
                              const following = quote.cloneNode(
                                false,
                              ) as HTMLElement;

                              while (line.nextSibling) {
                                following.appendChild(line.nextSibling);
                              }

                              quote.after(line);
                              if (following.childNodes.length) {
                                line.after(following);
                              }

                              if (!quote.childNodes.length) quote.remove();
                            }

                            if (root.contains(start)) {
                              const restored = root.ownerDocument.createRange();
                              restored.setStart(start, offset);
                              restored.collapse(true);
                              selection.removeAllRanges();
                              selection.addRange(restored);
                              selectionRef.current = restored.cloneRange();
                            }

                            emit();
                          }
                        }
                      }
                    }

                    return;
                  }

                  if (event.key !== "Enter") return;

                  if (!inline && !event.nativeEvent.isComposing) {
                    const root = ref.current;
                    const selection = root?.ownerDocument.getSelection();
                    const node = selection?.anchorNode;
                    const parent =
                      node?.nodeType === 1
                        ? (node as Element)
                        : node?.parentElement;

                    const code = parent?.closest<HTMLElement>("pre");

                    if (root && code && root.contains(code)) {
                      event.preventDefault();
                      if (
                        !event.shiftKey &&
                        !event.altKey &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        code.hasAttribute("data-rte-code-block") &&
                        selection?.rangeCount
                      ) {
                        const restored = exitCodeBlockAtEnd(
                          code,
                          selection.getRangeAt(0),
                        );

                        if (restored) {
                          root.focus();
                          selection.removeAllRanges();
                          selection.addRange(restored);
                          selectionRef.current = restored.cloneRange();
                          emit();
                          saveSelection();
                          return;
                        }
                      }

                      const atEnd =
                        code.hasAttribute("data-rte-code-block") &&
                        selection?.rangeCount &&
                        isAtCodeBlockEnd(code, selection.getRangeAt(0));

                      root.ownerDocument.execCommand("insertLineBreak");
                      if (atEnd) normalizeTrailingCodeBreak(code);
                      emit();
                      return;
                    }
                  }

                  if (inline) {
                    event.preventDefault();
                  } else if (event.shiftKey) {
                    event.preventDefault();
                    ref.current?.ownerDocument.execCommand("insertLineBreak");
                    emit();
                  }
                }}
              />
            </ContextMenuTrigger>
            {!inline && !disabled && (
              <ContextMenuContent
                ref={contextMenuRef}
                container={portalElement ?? ref.current?.ownerDocument.body}
                data-rte-popup={popupId}
                className="z-[60] min-w-0 overflow-visible border-0 bg-transparent p-0 shadow-none"
                style={{ animation: "none" }}
                onOpenAutoFocus={(event) => event.preventDefault()}
                onCloseAutoFocus={(event) => event.preventDefault()}
                onInteractOutside={(event) => {
                  const target = event.target as Element;
                  if (
                    imageAssetOpen ||
                    pageSelectorOpen ||
                    target.closest?.(`[data-rte-popup="${popupId}"]`)
                  ) {
                    event.preventDefault();
                  }
                }}
              >
                <EditableToolbar editor={editor} contextMenu />
                <ContextMenuItem
                  ref={contextMenuCloseRef}
                  aria-hidden="true"
                  tabIndex={-1}
                  style={{ display: "none" }}
                />
              </ContextMenuContent>
            )}
          </ContextMenu>
          {!inline && !disabled && <ImageActions editor={editor} />}
          {!inline && !disabled && variant !== "markdown" && (
            <TableFloatingToolbar editor={editor} />
          )}
          {!inline && (
            <div
              ref={codeOverlayRef}
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                zIndex: 1,
                pointerEvents: "none",
                userSelect: "none",
              }}
            />
          )}
          {!inline && (
            <div
              ref={codeControlsRef}
              style={{
                position: "absolute",
                inset: 0,
                zIndex: 2,
                pointerEvents: "none",
              }}
            >
              {codeBlocks.map(({ id, block, top, left, width, language }) => (
                <span
                  key={id}
                  style={{
                    position: "absolute",
                    top,
                    left,
                    width,
                    height: "2.5rem",
                    pointerEvents: "none",
                  }}
                >
                  <CodeBlockActions
                    language={language}
                    getText={() => codeText(block)}
                    popupId={popupId}
                    languageOpen={openCodeLanguageId === id}
                    onLanguageOpenChange={
                      disabled
                        ? undefined
                        : (open) => setOpenCodeLanguageId(open ? id : null)
                    }
                    onLanguageChange={
                      disabled
                        ? undefined
                        : (next) => changeCodeLanguage(block, next)
                    }
                  />
                </span>
              ))}
            </div>
          )}
        </Wrapper>
      );
    },
  ),
  { toMarkdown: bodyTextToMarkdown, fromMarkdown: markdownToBodyText },
);
