"use client";

import type { I18nFn } from "@hacado/i18n";
import { useI18n, useLocale } from "@hacado/i18n/client";
import { fontsOptions } from "@hacado/types/configuration/styling";
import { toast } from "@hacado/ui/sonner";
import { buildGoogleFontsUrl } from "@hacado/utils/fonts";
import React, { useEffect, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  applyArticleStyles,
  type RichTextAppearance,
} from "../../lib/article-styles";
import type { BodyBlock, RichTextValue } from "../../lib/body-text";
import { safeLinkUrl, toBodyTextValue } from "../../lib/body-text";
import { applyEmailTextStyles } from "../../lib/email-text-styles";
import { bodyTextToMarkdown, markdownToBodyText } from "../../lib/markdown";
import type { VariableData } from "../../lib/rich-text-types";
import { blockView, inlineView } from "../body-text-reader";
import { positionInPortalHost } from "../portal-position";
import {
  clipboardBlocks,
  clipboardInline,
  clipboardMarkdownCell,
} from "./clipboard";
import { highlightEditableCodeBlock } from "./code-block";
import { parseInline, parseMixedChildren } from "./dom-parser";

import { createEditorCommands } from "./editor-commands";
import { createInlineCommands } from "./inline-commands";
import { createSelectionController } from "./selection-controller";
import { useCodeOverlays, type CodeBlockControl } from "./use-code-overlays";
import { useImageEditor } from "./use-image-editor";
import { useToolbarLayout } from "./use-toolbar-layout";

type EditableTextCommonProps = Pick<
  React.AriaAttributes,
  "aria-describedby" | "aria-labelledby" | "aria-label" | "aria-invalid"
> & {
  document?: Document;
  className?: string;
  style?: React.CSSProperties;
  multiline?: boolean;
  /** Keep a toolbar visible above the multiline editor. */
  fixedToolbar?: boolean;
  /** Optional typography shared with the corresponding reader. */
  appearance?: RichTextAppearance;
  inline?: boolean;
  disabled?: boolean;
  variables?: VariableData;
  allowCatalogFonts?: boolean;
  usesAbsoluteUrl?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
  portalElement?: HTMLElement | null;
  id?: string;
  placeholder?: string;
  onClick?: React.MouseEventHandler<HTMLDivElement | HTMLSpanElement>;
  onBlur?: React.FocusEventHandler<HTMLDivElement | HTMLSpanElement>;
  editorRef?: React.Ref<HTMLElement>;
};

export type EditableTextProps = EditableTextCommonProps &
  (
    | {
        variant?: "full";
        value: unknown;
        onChange: (value: RichTextValue) => void;
        onUploadComplete?: (value: RichTextValue) => void;
      }
    | {
        variant: "markdown";
        value?: string;
        onChange: (value: string) => void;
        onUploadComplete?: (value: string) => void;
      }
  );

export type EditableTextController = {
  selectImage: (image: HTMLElement) => void;
  t: I18nFn<"builder", undefined>;
  linkTextId: string;
  linkUrlId: string;
  linkNewTabId: string;
  popupId: string;
  ref: React.RefObject<HTMLSpanElement | HTMLDivElement | null>;
  codeOverlayRef: React.RefObject<HTMLDivElement | null>;
  codeControlsRef: React.RefObject<HTMLDivElement | null>;
  codeBlocks: CodeBlockControl[];
  openCodeLanguageId: number | null;
  setOpenCodeLanguageId: React.Dispatch<React.SetStateAction<number | null>>;
  changeCodeLanguage: (block: HTMLElement, language: string) => void;
  toolbarRef: React.RefObject<HTMLDivElement | null>;
  setToolbarRef: (node: HTMLDivElement | null) => void;
  toolbarGroupRefs: React.RefObject<Record<string, HTMLDivElement | null>>;
  toolbarItemRefs: React.RefObject<Record<string, HTMLSpanElement | null>>;
  moreGroupRef: React.RefObject<HTMLDivElement | null>;
  overflowItems: string[];
  toolbarOffset: number;
  toolbarOffsetY: number;
  selectionRef: React.RefObject<Range | null>;
  linkActionRef: React.RefObject<HTMLDivElement | null>;
  linkAction: {
    href: string;
    top: number;
    left: number;
  } | null;
  variableRangeRef: React.RefObject<Range | null>;
  variablePopup: {
    query: string;
    top: number;
    left: number;
  } | null;
  setVariablePopup: React.Dispatch<
    React.SetStateAction<{
      query: string;
      top: number;
      left: number;
    } | null>
  >;
  toolbarPosition: {
    top: number;
    left: number;
  } | null;
  moreOpen: boolean;
  setMoreOpen: React.Dispatch<React.SetStateAction<boolean>>;
  tableOpen: boolean;
  setTableOpen: React.Dispatch<React.SetStateAction<boolean>>;
  tableBordersOpen: boolean;
  setTableBordersOpen: React.Dispatch<React.SetStateAction<boolean>>;
  blockMenuOpen: boolean;
  setBlockMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  listStyleOpen: boolean;
  setListStyleOpen: React.Dispatch<React.SetStateAction<boolean>>;
  listStyle: string;
  setListStyle: React.Dispatch<React.SetStateAction<string>>;
  selectedListRef: React.RefObject<HTMLElement | null>;
  alignMenuOpen: boolean;
  setAlignMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  alignment: string;
  selectedAlignments: string[];
  blockType: string;
  active: Record<string, boolean>;
  selectedTypes: string[];
  caretToolbar: boolean;
  contextMenuOpen: boolean;
  setContextMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  contextMenuOpenRef: React.RefObject<boolean>;
  contextMenuRef: React.RefObject<HTMLDivElement | null>;
  contextMenuCloseRef: React.RefObject<HTMLDivElement | null>;
  selectedStyles: Record<string, string[]>;
  linkOpen: boolean;
  pageSelectorOpen: boolean;
  setPageSelectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setLinkOpen: React.Dispatch<React.SetStateAction<boolean>>;
  linkText: string;
  setLinkText: React.Dispatch<React.SetStateAction<string>>;
  linkUrl: string;
  setLinkUrl: React.Dispatch<React.SetStateAction<string>>;
  linkNewTab: boolean;
  setLinkNewTab: React.Dispatch<React.SetStateAction<boolean>>;
  linkAcrossBlocks: boolean;
  activeLinkRef: React.RefObject<HTMLAnchorElement | null>;
  openPicker: "color" | "backgroundColor" | null;
  setOpenPicker: React.Dispatch<
    React.SetStateAction<"color" | "backgroundColor" | null>
  >;
  openFontMenu: "size" | "family" | "weight" | null;
  setOpenFontMenu: React.Dispatch<
    React.SetStateAction<"size" | "family" | "weight" | null>
  >;
  fontSizeDraft: string;
  setFontSizeDraft: React.Dispatch<React.SetStateAction<string>>;
  fontSizeDraftRef: React.RefObject<string>;
  fontSizeDirtyRef: React.RefObject<boolean>;
  commitFontSizeRef: React.RefObject<() => void>;
  fontSizeTimerRef: React.RefObject<ReturnType<typeof setTimeout> | null>;
  fontSizeInputRef: React.RefObject<HTMLInputElement | null>;
  fontSizeTriggerRef: React.RefObject<HTMLButtonElement | null>;
  restoreFontSelectionOnCloseRef: React.RefObject<boolean>;
  fontSizePresetPointerRef: React.RefObject<boolean>;
  fontSizeStepKeyRef: React.RefObject<boolean>;
  fontLibraryRef: React.RefObject<HTMLDivElement | null>;
  inline: boolean;
  initial: React.RefObject<string>;
  emit: () => BodyBlock[] | undefined;
  detectVariable: () => void;
  command: (name: string, argument?: string, singleBlock?: boolean) => void;
  toggleAlignment: (value: "left" | "center" | "right") => void;
  toggleInlineCode: () => void;
  inlineStyle: (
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
    restoreFocus?: boolean,
  ) => void;
  catalogFont: (family: string | undefined) => void;
  prepareLink: () => void;
  applyLink: () => void;
  removeLink: () => void;
  restoreEditorSelection: () => void;
  saveSelection: () => void;
  paste: (event: React.ClipboardEvent<HTMLDivElement>) => void;
  copyCode: (event: React.ClipboardEvent<HTMLElement>, cut?: boolean) => void;
  uploading: boolean;
  imageOpen: boolean;
  setImageOpen: React.Dispatch<React.SetStateAction<boolean>>;
  imageAssetOpen: boolean;
  setImageAssetOpen: React.Dispatch<React.SetStateAction<boolean>>;
  selectedImage: HTMLElement | null;
  setSelectedImage: React.Dispatch<React.SetStateAction<HTMLElement | null>>;
  imagePosition: {
    top: number;
    left: number;
    width: number;
    height: number;
    toolbarTop: number;
    toolbarLeft: number;
  } | null;
  imageActionRef: React.RefObject<HTMLDivElement | null>;
  imagePopoverRef: React.RefObject<HTMLDivElement | null>;
  insertImage: (src: string, alt?: string, caption?: string) => void;
  uploadImages: (files: File[], target?: HTMLElement | null) => void;
  updateImage: (src: string, caption?: string, alt?: string) => void;
  alignImage: (alignment: "left" | "center" | "right") => void;
  resizeImage: (event: React.PointerEvent, side: "left" | "right") => void;
  resizeImageBy: (delta: number) => void;
  className: string | undefined;
  style: React.CSSProperties | undefined;
  variant: "full" | "markdown";
  markdownTableCell: boolean;
  portalElement: HTMLElement | null | undefined;
  id: string | undefined;
  placeholder: string;
  empty: boolean;
  onClick:
    | React.MouseEventHandler<HTMLSpanElement | HTMLDivElement>
    | undefined;
  editorRef: React.Ref<HTMLElement> | undefined;
  disabled: boolean;
  fixedToolbar: boolean;
  activeToolbar: "fixed" | "floating";
  activateToolbar: (next: "fixed" | "floating") => void;
  fixedToolbarLayout: {
    setToolbarRef: (node: HTMLDivElement | null) => void;
    toolbarRef: React.RefObject<HTMLDivElement | null>;
    toolbarGroupRefs: React.RefObject<Record<string, HTMLDivElement | null>>;
    toolbarItemRefs: React.RefObject<Record<string, HTMLSpanElement | null>>;
    moreGroupRef: React.RefObject<HTMLDivElement | null>;
    overflowItems: string[];
    toolbarOffset: number;
    toolbarOffsetY: number;
  };
  onBlur: (event: React.FocusEvent<HTMLDivElement | HTMLSpanElement>) => void;
  variables: VariableData | undefined;
  allowCatalogFonts: boolean;
  usesAbsoluteUrl: boolean;
  onUploadingChange: ((uploading: boolean) => void) | undefined;
};

export function useEditableTextController({
  value,
  onChange,
  className,
  style,
  variant = "full",
  fixedToolbar: fixedToolbarProp = false,
  appearance,
  multiline: multilineProp,
  portalElement,
  id,
  placeholder: placeholderProp,
  onClick,
  editorRef,
  disabled = false,
  onBlur,
  variables,
  allowCatalogFonts = false,
  usesAbsoluteUrl = false,
  onUploadingChange,
  onUploadComplete,
}: EditableTextProps): EditableTextController {
  const multiline = multilineProp ?? variant === "markdown";
  const fixedToolbar = multiline && fixedToolbarProp;
  const t = useI18n("builder");
  const locale = useLocale();
  const placeholder =
    placeholderProp ?? t("pageBuilder.blocks.inlineText.placeholder");

  const linkTextId = React.useId();
  const linkUrlId = React.useId();
  const linkNewTabId = React.useId();
  const popupId = React.useId();
  const ref = useRef<HTMLDivElement | HTMLSpanElement>(null);
  const lastEmittedMarkdown = useRef(
    variant === "markdown" ? value : undefined,
  );

  const pendingMarkdownSync = useRef(false);
  const [blurSyncVersion, setBlurSyncVersion] = useState(0);
  const codeOverlayRef = useRef<HTMLDivElement>(null);
  const codeControlsRef = useRef<HTMLDivElement>(null);

  const selectionRef = useRef<Range | null>(null);
  const fixedAvoidRef = useRef<HTMLDivElement | null>(null);
  const linkActionRef = useRef<HTMLDivElement>(null);
  const [linkAction, setLinkAction] = useState<{
    href: string;
    top: number;
    left: number;
  } | null>(null);

  const variableRangeRef = useRef<Range | null>(null);
  const [variablePopup, setVariablePopup] = useState<{
    query: string;
    top: number;
    left: number;
  } | null>(null);

  const [toolbarPosition, setToolbarPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const [moreOpen, setMoreOpen] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [tableBordersOpen, setTableBordersOpen] = useState(false);
  const [blockMenuOpen, setBlockMenuOpen] = useState(false);
  const [listStyleOpen, setListStyleOpen] = useState(false);
  const [openCodeLanguageId, setOpenCodeLanguageId] = useState<number | null>(
    null,
  );

  const [listStyle, setListStyle] = useState("");
  const selectedListRef = useRef<HTMLElement | null>(null);
  const [alignMenuOpen, setAlignMenuOpen] = useState(false);
  const [alignment, setAlignment] = useState("left");
  const [selectedAlignments, setSelectedAlignments] = useState<string[]>([]);
  const [blockType, setBlockType] = useState("p");
  const [active, setActive] = useState<Record<string, boolean>>({});
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [caretToolbar, setCaretToolbar] = useState(true);
  const [activeToolbar, setActiveToolbar] = useState<"fixed" | "floating">(
    "fixed",
  );

  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const contextMenuOpenRef = useRef(false);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const contextMenuCloseRef = useRef<HTMLDivElement>(null);
  const [selectedStyles, setSelectedStyles] = useState<
    Record<string, string[]>
  >({});

  const [linkOpen, setLinkOpen] = useState(false);
  const [pageSelectorOpen, setPageSelectorOpen] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkNewTab, setLinkNewTab] = useState(false);
  const [linkAcrossBlocks, setLinkAcrossBlocks] = useState(false);
  const activeLinkRef = useRef<HTMLAnchorElement | null>(null);
  const [openPicker, setOpenPicker] = useState<
    "color" | "backgroundColor" | null
  >(null);

  const [openFontMenu, setOpenFontMenu] = useState<
    "size" | "family" | "weight" | null
  >(null);

  const [fontSizeDraft, setFontSizeDraft] = useState("");
  const fontSizeDraftRef = useRef("");
  const fontSizeDirtyRef = useRef(false);
  const commitFontSizeRef = useRef<() => void>(() => {});
  const fontSizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fontSizeInputRef = useRef<HTMLInputElement>(null);
  const fontSizeTriggerRef = useRef<HTMLButtonElement>(null);
  const restoreFontSelectionOnCloseRef = useRef(true);
  const fontSizePresetPointerRef = useRef(false);
  const fontSizeStepKeyRef = useRef(false);
  const fontLibraryRef = useRef<HTMLDivElement>(null);

  const current =
    variant === "markdown"
      ? markdownToBodyText(typeof value === "string" ? value : "")
      : toBodyTextValue(value);

  const inline = !multiline;
  const [empty, setEmpty] = useState(
    () =>
      current.length === 1 &&
      current[0].type === "paragraph" &&
      (current[0].content ?? []).every((leaf) => !leaf.text && !leaf.break),
  );

  const updateEmpty = (root: HTMLElement) => {
    const elements = Array.from(root.querySelectorAll("*"));
    setEmpty(
      !root.textContent &&
        elements.every((element) =>
          [
            "P",
            "SPAN",
            "BR",
            "A",
            "B",
            "STRONG",
            "I",
            "EM",
            "U",
            "S",
            "STRIKE",
            "DEL",
            "CODE",
            "SUP",
            "SUB",
          ].includes(element.tagName),
        ) &&
        root.querySelectorAll("p").length <= 1 &&
        root.querySelectorAll("br").length <= 1,
    );
  };

  const codeBlocks = useCodeOverlays(ref, codeOverlayRef, inline);
  const renderValue = () =>
    inline
      ? current
          .flatMap((block) => block.content ?? [])
          .map((leaf, index) => inlineView(leaf, index, appearance))
      : current.map((block, index) =>
          blockView(block, index, true, false, appearance),
        );

  const initial = useRef(
    renderToStaticMarkup(
      React.createElement(React.Fragment, null, renderValue()),
    ),
  );

  const emit = () => {
    const root = ref.current;
    if (!root) return;

    if (appearance === "article") applyArticleStyles(root);
    else if (appearance === "email") applyEmailTextStyles(root);

    updateEmpty(root);

    const blocks = inline
      ? [
          {
            type: "paragraph" as const,
            content: Array.from(root.childNodes).flatMap((node) =>
              parseInline(node),
            ),
          },
        ]
      : parseMixedChildren(root);

    if (inline) {
      for (const leaf of blocks[0].content ?? []) {
        const marks = leaf.marks;
        if (!marks) continue;

        if (
          typeof marks.fontSize === "string" &&
          /^\d+(\.\d+)?px$/.test(marks.fontSize)
        ) {
          marks.fontSize = Number.parseFloat(marks.fontSize);
        }

        if (
          typeof marks.fontWeight === "string" &&
          /^\d+$/.test(marks.fontWeight)
        ) {
          marks.fontWeight = Number(marks.fontWeight);
        }

        if (marks.letterSpacing === "-0.025em") marks.letterSpacing = "tight";
        if (marks.letterSpacing === "0.05em") marks.letterSpacing = "wide";
      }
    }

    const result = blocks.length
      ? blocks
      : [
          {
            type: "paragraph" as const,
            content: [{ text: root.textContent ?? "" }],
          },
        ];

    if (variant === "markdown") {
      const markdown = bodyTextToMarkdown(result);
      lastEmittedMarkdown.current = markdown;
      pendingMarkdownSync.current = false;
      (onChange as (value: string) => void)(markdown);
    } else (onChange as (value: RichTextValue) => void)(result);

    return result;
  };

  const images = useImageEditor({
    ref,
    locale,
    selectionRef,
    emit,
    usesAbsoluteUrl,
    portalElement,
    onUploadingChange,
    onUploadComplete: onUploadComplete
      ? (value) => {
          if (variant === "markdown") {
            (onUploadComplete as (value: string) => void)(
              bodyTextToMarkdown(value),
            );
          } else (onUploadComplete as (value: RichTextValue) => void)(value);
        }
      : undefined,
    progressText: (loaded, total) =>
      t("rte.body.imageUploadProgress", { loaded, total }),
    onError: () => toast.error(t("rte.body.imageUploadFailed")),
  });

  const changeCodeLanguage = (block: HTMLElement, language: string) => {
    const root = ref.current;
    if (!root?.contains(block)) return;

    if (language) block.dataset.codeLanguage = language;
    else delete block.dataset.codeLanguage;

    const restored = highlightEditableCodeBlock(block, selectionRef.current);
    if (restored && root.contains(restored.commonAncestorContainer)) {
      root.focus({ preventScroll: true });
      const selection = root.ownerDocument.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(restored);
      selectionRef.current = restored.cloneRange();
    }

    emit();
    if (restored) saveSelection();
  };

  const detectVariable = () => {
    const root = ref.current;
    const selection = root?.ownerDocument.getSelection();
    if (
      !root ||
      !variables ||
      !selection?.isCollapsed ||
      !selection.rangeCount ||
      selection.anchorNode?.nodeType !== 3
    ) {
      setVariablePopup(null);
      return;
    }

    const node = selection.anchorNode;
    const before = (node.textContent ?? "").slice(0, selection.anchorOffset);
    const start = before.lastIndexOf("{{");
    if (start < 0 || before.slice(start + 2).includes("}}")) {
      setVariablePopup(null);
      return;
    }

    const range = root.ownerDocument.createRange();
    range.setStart(node, start);
    range.setEnd(node, selection.anchorOffset);
    variableRangeRef.current = range;
    const rect = range.getBoundingClientRect();
    const view = root.ownerDocument.defaultView!;
    const position = portalElement
      ? positionInPortalHost(rect, portalElement, view, rect.height + 4)
      : { top: rect.bottom + view.scrollY + 4, left: rect.left + view.scrollX };

    setVariablePopup({
      query: before.slice(start + 2),
      top: position.top,
      left: portalElement ? position.left - rect.width / 2 : position.left,
    });
  };

  useEffect(() => {
    const root = ref.current;
    if (root && root === root.ownerDocument.activeElement) {
      if (variant === "markdown" && value !== lastEmittedMarkdown.current) {
        pendingMarkdownSync.current = true;
      }

      return;
    }

    if (
      !root ||
      contextMenuOpenRef.current ||
      images.uploading ||
      images.imageOpen ||
      tableOpen ||
      tableBordersOpen ||
      images.imageAssetOpen ||
      (images.selectedImage && root.contains(images.selectedImage)) ||
      moreOpen ||
      blockMenuOpen ||
      listStyleOpen ||
      openCodeLanguageId !== null ||
      alignMenuOpen ||
      linkOpen ||
      openPicker ||
      openFontMenu
    ) {
      return;
    }

    const html = renderToStaticMarkup(
      React.createElement(React.Fragment, null, renderValue()),
    );

    if (root.innerHTML !== html) root.innerHTML = html;
    if (variant === "markdown") {
      lastEmittedMarkdown.current = value;
      pendingMarkdownSync.current = false;
    }

    updateEmpty(root);
  }, [
    value,
    blurSyncVersion,
    moreOpen,
    tableOpen,
    tableBordersOpen,
    blockMenuOpen,
    listStyleOpen,
    openCodeLanguageId,
    alignMenuOpen,
    linkOpen,
    openPicker,
    openFontMenu,
    images.uploading,
    images.imageOpen,
    images.imageAssetOpen,
    images.selectedImage,
  ]);

  const { command, toggleAlignment } = createEditorCommands({
    ref,
    selectionRef,
    fontSizeInputRef,
    selectedAlignments,
    setBlockType,
    setSelectedStyles,
    emit,
    saveSelection: () => saveSelection(),
    restoreEditorSelection: () => restoreEditorSelection(),
  });

  const { toggleInlineCode, inlineStyle } = createInlineCommands({
    ref,
    selectionRef,
    fontSizeInputRef,
    setSelectedStyles,
    emit,
    saveSelection: () => saveSelection(),
  });

  commitFontSizeRef.current = () => {
    if (fontSizeTimerRef.current) {
      clearTimeout(fontSizeTimerRef.current);
      fontSizeTimerRef.current = null;
    }

    if (!fontSizeDirtyRef.current) return;

    fontSizeDirtyRef.current = false;
    const size = Number(fontSizeDraftRef.current);
    if (
      !fontSizeDraftRef.current ||
      (Number.isFinite(size) && size > 0 && size <= 300)
    ) {
      const input = fontSizeInputRef.current;
      const hadFocus = input?.ownerDocument.activeElement === input;
      inlineStyle(
        "fontSize",
        fontSizeDraftRef.current ? `${size}px` : "",
        false,
      );

      if (
        hadFocus &&
        input?.isConnected &&
        input.ownerDocument.activeElement !== input
      ) {
        input.focus({ preventScroll: true });
      }
    }
  };

  useEffect(
    () => () => {
      if (fontSizeTimerRef.current) clearTimeout(fontSizeTimerRef.current);
    },
    [],
  );

  const catalogFont = (family: string | undefined) => {
    const root = ref.current;
    if (!root || !family) return;

    const category = fontsOptions[family]?.category;
    const fallback =
      category === "serif"
        ? "serif"
        : category === "handwriting"
          ? "cursive"
          : category === "monospace"
            ? "monospace"
            : "sans-serif";

    const selector = `link[data-hacado-font="${CSS.escape(family)}"]`;
    if (!root.ownerDocument.head.querySelector(selector)) {
      const link = root.ownerDocument.createElement("link");
      link.rel = "stylesheet";
      link.href = buildGoogleFontsUrl(family);
      link.dataset.hacadoFont = family;
      root.ownerDocument.head.appendChild(link);
    }

    inlineStyle(
      "fontFamily",
      `'${family.replaceAll("'", "\\'")}', ${fallback}`,
    );
  };

  const prepareLink = () => {
    const root = ref.current;
    const range = selectionRef.current;
    if (!root || !range) return;

    const parent =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as Element)
        : range.startContainer.parentElement;

    const anchor = parent?.closest("a") as HTMLAnchorElement | null;
    activeLinkRef.current = anchor && root.contains(anchor) ? anchor : null;
    const endParent =
      range.endContainer.nodeType === Node.ELEMENT_NODE
        ? (range.endContainer as Element)
        : range.endContainer.parentElement;

    const blockSelector = "p,h1,h2,h3,h4,h5,h6,li,blockquote,pre";
    setLinkAcrossBlocks(
      parent?.closest(blockSelector) !== endParent?.closest(blockSelector),
    );

    setLinkText(activeLinkRef.current?.textContent ?? range.toString());
    setLinkUrl(activeLinkRef.current?.getAttribute("href") ?? "");
    setLinkNewTab(activeLinkRef.current?.target === "_blank");
  };

  const applyLink = () => {
    const root = ref.current;
    const range = selectionRef.current;
    const url = linkUrl.trim();
    if (!root || !range || linkAcrossBlocks || !safeLinkUrl(url)) {
      return;
    }

    const anchor =
      activeLinkRef.current ?? root.ownerDocument.createElement("a");

    anchor.setAttribute("href", url);
    anchor.style.textDecoration = "underline";
    if (linkNewTab) {
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
    } else {
      anchor.removeAttribute("target");
      anchor.removeAttribute("rel");
    }

    if (activeLinkRef.current) {
      if (anchor.textContent !== linkText) anchor.textContent = linkText;
    } else {
      const selectedText = range.toString();
      const fragment = range.extractContents();
      if (selectedText === linkText) anchor.append(fragment);
      else anchor.textContent = linkText;

      range.insertNode(anchor);
    }

    setLinkOpen(false);
    const selectedLink = root.ownerDocument.createRange();
    selectedLink.selectNodeContents(anchor);
    selectionRef.current = selectedLink;
    emit();
    restoreEditorSelection();
  };

  const removeLink = () => {
    const anchor = activeLinkRef.current;
    if (!anchor) return;

    const nodes = Array.from(anchor.childNodes);
    const range = anchor.ownerDocument.createRange();
    anchor.replaceWith(...nodes);
    if (nodes.length) {
      range.setStartBefore(nodes[0]);
      range.setEndAfter(nodes[nodes.length - 1]);
      selectionRef.current = range;
    } else {
      selectionRef.current = null;
    }

    activeLinkRef.current = null;
    setLinkOpen(false);
    emit();
    restoreEditorSelection();
  };

  const selectedNode = selectionRef.current?.startContainer;
  const selectedElement =
    selectedNode?.nodeType === 1
      ? (selectedNode as Element)
      : selectedNode?.parentElement;

  const selectedCell = selectedElement?.closest("td,th");
  const markdownTableCell =
    variant === "markdown" &&
    !!selectedCell &&
    !!ref.current?.contains(selectedCell);

  const {
    toolbarRef,
    setToolbarRef,
    toolbarGroupRefs,
    toolbarItemRefs,
    moreGroupRef,
    overflowItems,
    toolbarOffset,
    toolbarOffsetY,
  } = useToolbarLayout({
    toolbarPosition,
    fixedToolbar: false,
    avoidToolbarRef: fixedToolbar ? fixedAvoidRef : undefined,
    inline,
    variant,
    markdownTableCell,
    blockType,
    caretToolbar,
    contextMenuOpen,
    openFontMenu:
      !fixedToolbar || activeToolbar === "floating" ? openFontMenu : null,
    openPicker:
      !fixedToolbar || activeToolbar === "floating" ? openPicker : null,
    blockMenuOpen:
      (!fixedToolbar || activeToolbar === "floating") && blockMenuOpen,
    listStyleOpen:
      (!fixedToolbar || activeToolbar === "floating") && listStyleOpen,
    alignMenuOpen:
      (!fixedToolbar || activeToolbar === "floating") && alignMenuOpen,
    linkOpen: (!fixedToolbar || activeToolbar === "floating") && linkOpen,
    commitFontSizeRef,
    setOpenFontMenu,
    setOpenPicker,
    setBlockMenuOpen,
    setListStyleOpen,
    setAlignMenuOpen,
    setLinkOpen,
    moreOpen: (!fixedToolbar || activeToolbar === "floating") && moreOpen,
    setMoreOpen,
    restoreEditorSelection: () => restoreEditorSelection(),
    portalElement,
    ref,
    selectionRef,
    selectedStyles,
  });

  const fixedToolbarLayout = useToolbarLayout({
    toolbarPosition,
    fixedToolbar: true,
    inline,
    variant,
    markdownTableCell,
    blockType,
    caretToolbar: false,
    contextMenuOpen,
    openFontMenu: activeToolbar === "fixed" ? openFontMenu : null,
    openPicker: activeToolbar === "fixed" ? openPicker : null,
    blockMenuOpen: activeToolbar === "fixed" && blockMenuOpen,
    listStyleOpen: activeToolbar === "fixed" && listStyleOpen,
    alignMenuOpen: activeToolbar === "fixed" && alignMenuOpen,
    linkOpen: activeToolbar === "fixed" && linkOpen,
    commitFontSizeRef,
    setOpenFontMenu,
    setOpenPicker,
    setBlockMenuOpen,
    setListStyleOpen,
    setAlignMenuOpen,
    setLinkOpen,
    moreOpen: activeToolbar === "fixed" && moreOpen,
    setMoreOpen,
    restoreEditorSelection: () => restoreEditorSelection(),
    portalElement,
    ref,
    selectionRef,
    selectedStyles,
  });

  const setFixedToolbarRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      fixedAvoidRef.current = node;
      fixedToolbarLayout.setToolbarRef(node);
    },
    [fixedToolbarLayout.setToolbarRef],
  );

  const { restoreEditorSelection, saveSelection, updateToolbarPosition } =
    createSelectionController({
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
      codeLanguageOpen: openCodeLanguageId !== null,
      imageOpen:
        images.imageOpen ||
        images.imageAssetOpen ||
        tableOpen ||
        tableBordersOpen,
      contextMenuOpenRef,
      alignMenuOpen,
      linkOpen,
      openPicker,
      openFontMenu,
      toolbarRef,
      fixedToolbarRef: fixedToolbarLayout.toolbarRef,
      setCaretToolbar,
      setSelectedStyles,
      setActive,
      setSelectedTypes,
      setBlockType,
      selectedListRef,
      setListStyle,
      setSelectedAlignments,
      setAlignment,
    });

  useEffect(() => {
    const doc = ref.current?.ownerDocument;
    if (!doc) return;

    doc.addEventListener("selectionchange", saveSelection);
    return () => doc.removeEventListener("selectionchange", saveSelection);
  });

  useEffect(() => {
    if (contextMenuOpen && !caretToolbar) contextMenuCloseRef.current?.click();
  }, [contextMenuOpen, caretToolbar]);

  useEffect(() => {
    if (
      images.imageOpen &&
      !images.imageAssetOpen &&
      !images.selectedImage &&
      !contextMenuOpen &&
      !fixedToolbar &&
      (!toolbarPosition || caretToolbar)
    ) {
      images.setImageOpen(false);
    }
  }, [
    images.imageOpen,
    images.imageAssetOpen,
    images.selectedImage,
    contextMenuOpen,
    toolbarPosition,
    caretToolbar,
    fixedToolbar,
  ]);

  useEffect(() => {
    const source = ref.current?.ownerDocument.defaultView;
    const target = portalElement?.ownerDocument.defaultView ?? source;
    if (!source || !target) return;

    let frame = 0;
    const onScroll = (event: Event) => {
      if (
        !event.isTrusted ||
        (!toolbarRef.current && !fixedToolbarLayout.toolbarRef.current)
      ) {
        return;
      }

      updateToolbarPosition();
      if (frame) target.cancelAnimationFrame(frame);
      frame = target.requestAnimationFrame(() => {
        // Document scroll events reach window listeners while providing a Node
        // target for components that inspect the scrolling ancestor.
        target.document.dispatchEvent(new target.Event("scroll"));
      });
    };

    source.addEventListener("scroll", onScroll, true);
    return () => {
      source.removeEventListener("scroll", onScroll, true);
      if (frame) target.cancelAnimationFrame(frame);
    };
  }, [portalElement]);

  useEffect(() => {
    const root = ref.current;
    const range = selectionRef.current;
    const view = root?.ownerDocument.defaultView as
      | (Window & typeof globalThis)
      | null;

    const menuOpen =
      moreOpen ||
      blockMenuOpen ||
      listStyleOpen ||
      openCodeLanguageId !== null ||
      alignMenuOpen ||
      linkOpen ||
      openPicker ||
      openFontMenu;

    if (
      !menuOpen ||
      !root ||
      !range ||
      range.collapsed ||
      !root.contains(range.commonAncestorContainer) ||
      !view
    ) {
      return;
    }

    if (!view.CSS?.highlights || !view.Highlight) {
      const overlay = root.ownerDocument.createElement("div");
      overlay.setAttribute("aria-hidden", "true");
      overlay.dataset.rteSelection = popupId;
      overlay.style.cssText =
        "position:fixed;inset:0;pointer-events:none;z-index:2147483646";

      root.ownerDocument.body.appendChild(overlay);
      const update = () => {
        overlay.replaceChildren(
          ...Array.from(range.getClientRects(), (rect) => {
            const marker = root.ownerDocument.createElement("span");
            marker.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;background:rgba(59,130,246,0.3)`;
            return marker;
          }),
        );
      };

      update();
      view.addEventListener("scroll", update, true);
      view.addEventListener("resize", update);
      return () => {
        view.removeEventListener("scroll", update, true);
        view.removeEventListener("resize", update);
        overlay.remove();
      };
    }

    const name = `rte-selection-${popupId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const style = root.ownerDocument.createElement("style");
    style.textContent = `::highlight(${name}) { background-color: rgba(59, 130, 246, 0.3); }`;
    root.ownerDocument.head.appendChild(style);
    view.CSS.highlights.set(name, new view.Highlight(range.cloneRange()));
    return () => {
      view.CSS.highlights.delete(name);
      style.remove();
    };
  }, [
    popupId,
    moreOpen,
    blockMenuOpen,
    listStyleOpen,
    openCodeLanguageId,
    alignMenuOpen,
    linkOpen,
    openPicker,
    openFontMenu,
    selectedStyles,
  ]);

  useEffect(() => {
    const editorDocument = ref.current?.ownerDocument;
    const toolbarDocument = portalElement?.ownerDocument ?? editorDocument;
    const docs = new Set(
      [editorDocument, toolbarDocument].filter((doc): doc is Document => !!doc),
    );

    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      const element =
        target.nodeType === 1 ? (target as Element) : target.parentElement;

      if (pageSelectorOpen || images.imageAssetOpen) return;

      const insideImage = !!images.selectedImage?.contains(target);
      const insideImageAction =
        !!images.imageActionRef.current?.contains(target);

      const insideImagePopover =
        !!images.imagePopoverRef.current?.contains(target);

      const insideImageResize = !!element?.closest(
        `[data-rte-image-resize="${popupId}"]`,
      );

      const insideImageAlignment = !!element?.closest(
        `[data-rte-image-alignment="${popupId}"]`,
      );

      if (
        !insideImage &&
        !insideImageAction &&
        !insideImagePopover &&
        !insideImageResize &&
        !insideImageAlignment
      ) {
        if (
          images.imageOpen &&
          (images.selectedImage ||
            (!toolbarRef.current?.contains(target) &&
              !fixedToolbarLayout.toolbarRef.current?.contains(target)))
        ) {
          images.setImageOpen(false);
        }

        if (images.selectedImage) images.setSelectedImage(null);
      }

      if (
        toolbarRef.current?.contains(target) ||
        fixedToolbarLayout.toolbarRef.current?.contains(target) ||
        linkActionRef.current?.contains(target) ||
        codeControlsRef.current?.contains(target)
      ) {
        restoreFontSelectionOnCloseRef.current =
          !!fontSizeTriggerRef.current?.contains(target);

        return;
      }

      if (element?.closest(`[data-rte-popup="${popupId}"]`)) {
        restoreFontSelectionOnCloseRef.current = true;
        return;
      }

      const combobox = fontLibraryRef.current?.querySelector<HTMLButtonElement>(
        '[role="combobox"][aria-expanded="true"]',
      );

      const popup = combobox?.ownerDocument.getElementById(
        combobox.getAttribute("aria-controls") ?? "",
      );

      if (popup?.contains(target)) return;

      restoreFontSelectionOnCloseRef.current = false;

      const insideEditor = !!ref.current?.contains(target);
      if (insideEditor && editorDocument === toolbarDocument) return;

      if (
        contextMenuOpenRef.current &&
        editorDocument !== toolbarDocument &&
        target.ownerDocument === editorDocument
      ) {
        contextMenuCloseRef.current?.click();
      }

      commitFontSizeRef.current();

      setMoreOpen(false);
      setTableOpen(false);
      setTableBordersOpen(false);
      setBlockMenuOpen(false);
      setListStyleOpen(false);
      setOpenCodeLanguageId(null);
      setAlignMenuOpen(false);
      setLinkOpen(false);
      setOpenPicker(null);
      setOpenFontMenu(null);
      if (!insideEditor) {
        selectionRef.current = null;
        setToolbarPosition(null);
        if (fixedToolbar) {
          setActive({});
          setSelectedTypes([]);
          setSelectedStyles({});
          setBlockType("p");
          setSelectedAlignments([]);
          setListStyle("");
        }
      }
    };

    docs.forEach((doc) => doc.addEventListener("pointerdown", dismiss, true));

    return () =>
      docs.forEach((doc) =>
        doc.removeEventListener("pointerdown", dismiss, true),
      );
  }, [
    portalElement,
    popupId,
    images.selectedImage,
    images.imageOpen,
    images.imageAssetOpen,
    pageSelectorOpen,
    fixedToolbar,
  ]);

  useEffect(() => {
    const docs = new Set(
      [ref.current?.ownerDocument, portalElement?.ownerDocument].filter(
        (doc): doc is Document => !!doc,
      ),
    );

    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        ref.current?.contains(target) ||
        linkActionRef.current?.contains(target)
      ) {
        return;
      }

      setLinkAction(null);
    };

    docs.forEach((doc) => doc.addEventListener("pointerdown", dismiss, true));
    return () =>
      docs.forEach((doc) =>
        doc.removeEventListener("pointerdown", dismiss, true),
      );
  }, [portalElement]);

  const paste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (!inline) {
      const files = Array.from(event.clipboardData.files).filter((file) =>
        file.type.startsWith("image/"),
      );

      if (!files.length) {
        for (const item of Array.from(event.clipboardData.items)) {
          if (item.kind === "file" && item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) files.push(file);
          }
        }
      }

      if (files.length) {
        event.preventDefault();
        images.uploadImages(files);
        return;
      }
    }

    event.preventDefault();
    const root = ref.current;
    if (!root) return;

    const anchor = root.ownerDocument.getSelection()?.anchorNode;
    const parent =
      anchor?.nodeType === 1 ? (anchor as Element) : anchor?.parentElement;

    if (!inline && parent?.closest("pre") && root.contains(parent)) {
      const lines = (
        event.clipboardData.getData("text/plain") ||
        event.clipboardData.getData("text/markdown")
      ).split(/\r\n|\r|\n/);

      lines.forEach((line, index) => {
        if (index) root.ownerDocument.execCommand("insertLineBreak");
        if (line) root.ownerDocument.execCommand("insertText", false, line);
      });

      emit();
      return;
    }

    const text = event.clipboardData.getData("text/plain");
    const blocks = clipboardBlocks(root.ownerDocument, {
      html: event.clipboardData.getData("text/html"),
      markdown: event.clipboardData.getData("text/markdown"),
      text,
      variant,
    });

    const cell = parent?.closest("td,th");
    const singleLine =
      inline || (variant === "markdown" && cell && root.contains(cell));

    if (!blocks) {
      root.ownerDocument.execCommand(
        "insertText",
        false,
        singleLine ? text.replace(/\s*(?:\r\n|\r|\n)\s*/g, " ") : text,
      );

      emit();
      return;
    }

    if (inline) {
      const html = renderToStaticMarkup(
        React.createElement(
          React.Fragment,
          null,
          clipboardInline(blocks).map((leaf, index) =>
            inlineView(leaf, index, appearance),
          ),
        ),
      );

      root.ownerDocument.execCommand("insertHTML", false, html);
      emit();
      return;
    }

    const pasteBlocks =
      variant === "markdown" && cell && root.contains(cell)
        ? clipboardMarkdownCell(blocks)
        : blocks;

    const safeHtml = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        pasteBlocks.map((block, index) =>
          blockView(block, index, true, false, appearance),
        ),
      ),
    );

    const paragraph =
      parent?.closest<HTMLElement>("p") ??
      (parent === root &&
      root.children.length === 1 &&
      root.firstElementChild?.tagName === "P"
        ? (root.firstElementChild as HTMLElement)
        : null);

    const pastedBlock = pasteBlocks.length === 1 ? pasteBlocks[0] : undefined;
    if (
      paragraph &&
      root.contains(paragraph) &&
      !paragraph.textContent &&
      !paragraph.querySelector("img,figure,hr,table") &&
      pastedBlock?.type === "paragraph" &&
      (pastedBlock.align || pastedBlock.indent || pastedBlock.lineHeight)
    ) {
      for (const span of paragraph.querySelectorAll("span")) {
        if (!span.textContent && !span.querySelector("br,img,hr")) {
          span.remove();
        }
      }

      const range = root.ownerDocument.createRange();
      range.selectNode(paragraph);
      const selection = root.ownerDocument.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }

    root.ownerDocument.execCommand("insertHTML", false, safeHtml);
    emit();
  };

  const copyCode = (event: React.ClipboardEvent<HTMLElement>, cut = false) => {
    const root = ref.current;
    const selection = root?.ownerDocument.getSelection();
    if (!root || !selection?.rangeCount || selection.isCollapsed) return;

    const range = selection.getRangeAt(0);
    const containsHighlightedCode = Array.from(
      root.querySelectorAll<HTMLElement>("pre[data-code-language] > code"),
    ).some(
      (code) =>
        code.style.color === "transparent" && range.intersectsNode(code),
    );

    if (!containsHighlightedCode) return;

    const fragment = range.cloneContents();
    for (const code of fragment.querySelectorAll<HTMLElement>("code")) {
      if (code.style.color === "transparent") {
        code.style.removeProperty("color");
        code.style.removeProperty("caret-color");
      }
    }

    const wrapper = root.ownerDocument.createElement("div");
    wrapper.appendChild(fragment);
    event.clipboardData.setData("text/plain", selection.toString());
    event.clipboardData.setData("text/html", wrapper.innerHTML);
    event.preventDefault();
    if (cut) {
      root.ownerDocument.execCommand("delete");
      emit();
    }
  };

  const activateToolbar = (next: "fixed" | "floating") => {
    if (!fixedToolbar || activeToolbar === next) return;

    commitFontSizeRef.current();
    setMoreOpen(false);
    setTableOpen(false);
    setTableBordersOpen(false);
    setBlockMenuOpen(false);
    setListStyleOpen(false);
    setAlignMenuOpen(false);
    setLinkOpen(false);
    setOpenPicker(null);
    setOpenFontMenu(null);
    if (!images.selectedImage && !images.imageAssetOpen) {
      images.setImageOpen(false);
    }

    setActiveToolbar(next);
  };

  return {
    className,
    style,
    variant,
    markdownTableCell,
    portalElement,
    id,
    placeholder,
    empty,
    onClick,
    editorRef,
    disabled,
    fixedToolbar,
    activeToolbar,
    activateToolbar,
    fixedToolbarLayout: {
      ...fixedToolbarLayout,
      setToolbarRef: setFixedToolbarRef,
    },
    onBlur: (event: React.FocusEvent<HTMLDivElement | HTMLSpanElement>) => {
      onBlur?.(event);
      if (pendingMarkdownSync.current) {
        setBlurSyncVersion((version) => version + 1);
      }
    },
    variables,
    allowCatalogFonts,
    usesAbsoluteUrl,
    onUploadingChange,
    ...images,
    selectImage: (image: HTMLElement) => {
      setToolbarPosition(null);
      setLinkAction(null);
      images.setSelectedImage(image);
    },
    t,
    linkTextId,
    linkUrlId,
    linkNewTabId,
    popupId,
    ref,
    codeOverlayRef,
    codeControlsRef,
    codeBlocks,
    openCodeLanguageId,
    setOpenCodeLanguageId,
    changeCodeLanguage,
    toolbarRef,
    setToolbarRef,
    toolbarGroupRefs,
    toolbarItemRefs,
    moreGroupRef,
    overflowItems,
    toolbarOffset,
    toolbarOffsetY,
    selectionRef,
    linkActionRef,
    linkAction,
    variableRangeRef,
    variablePopup,
    setVariablePopup,
    toolbarPosition,
    moreOpen,
    setMoreOpen,
    tableOpen,
    setTableOpen,
    tableBordersOpen,
    setTableBordersOpen,
    blockMenuOpen,
    setBlockMenuOpen,
    listStyleOpen,
    setListStyleOpen,
    listStyle,
    setListStyle,
    selectedListRef,
    alignMenuOpen,
    setAlignMenuOpen,
    alignment,
    selectedAlignments,
    blockType,
    active,
    selectedTypes,
    caretToolbar,
    contextMenuOpen,
    setContextMenuOpen,
    contextMenuOpenRef,
    contextMenuRef,
    contextMenuCloseRef,
    selectedStyles,
    linkOpen,
    pageSelectorOpen,
    setPageSelectorOpen,
    setLinkOpen,
    linkText,
    setLinkText,
    linkUrl,
    setLinkUrl,
    linkNewTab,
    setLinkNewTab,
    linkAcrossBlocks,
    activeLinkRef,
    openPicker,
    setOpenPicker,
    openFontMenu,
    setOpenFontMenu,
    fontSizeDraft,
    setFontSizeDraft,
    fontSizeDraftRef,
    fontSizeDirtyRef,
    commitFontSizeRef,
    fontSizeTimerRef,
    fontSizeInputRef,
    fontSizeTriggerRef,
    restoreFontSelectionOnCloseRef,
    fontSizePresetPointerRef,
    fontSizeStepKeyRef,
    fontLibraryRef,
    inline,
    initial,
    emit,
    detectVariable,
    command,
    toggleAlignment,
    toggleInlineCode,
    inlineStyle,
    catalogFont,
    prepareLink,
    applyLink,
    removeLink,
    restoreEditorSelection,
    saveSelection,
    paste,
    copyCode,
  };
}
