import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { BodyBlock, RichTextValue } from "../../lib/body-text";
import { safeImageUrl } from "../../lib/body-text";
import { blockView } from "../body-text-reader";
import { positionInPortalHost } from "../portal-position";

type Options = {
  ref: React.RefObject<HTMLElement | null>;
  selectionRef: React.RefObject<Range | null>;
  emit: () => RichTextValue | undefined;
  usesAbsoluteUrl: boolean;
  portalElement?: HTMLElement | null;
  locale: string;
  onUploadingChange?: (uploading: boolean) => void;
  onUploadComplete?: (value: RichTextValue) => void;
  progressText: (loaded: string, total: string) => string;
  onError: () => void;
};

export function useImageEditor(options: Options) {
  const optionsRef = React.useRef(options);
  optionsRef.current = options;
  const uploadsRef = React.useRef(new Set<XMLHttpRequest>());
  const objectUrlsRef = React.useRef(new Set<string>());
  const mountedRef = React.useRef(true);
  const [uploading, setUploading] = React.useState(false);
  const [imageOpen, setImageOpen] = React.useState(false);
  const [imageAssetOpen, setImageAssetOpen] = React.useState(false);
  const [selectedImage, setSelectedImage] = React.useState<HTMLElement | null>(
    null,
  );

  const [alignmentVersion, setAlignmentVersion] = React.useState(0);

  const [imagePosition, setImagePosition] = React.useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    toolbarTop: number;
    toolbarLeft: number;
  } | null>(null);

  const imageActionRef = React.useRef<HTMLDivElement>(null);
  const imagePopoverRef = React.useRef<HTMLDivElement>(null);

  const createImage = (block: BodyBlock) => {
    const root = optionsRef.current.ref.current;
    if (!root) return null;

    const template = root.ownerDocument.createElement("template");
    template.innerHTML = renderToStaticMarkup(
      blockView(block, 0, true) as React.ReactElement,
    );

    return template.content.querySelector<HTMLElement>(
      "figure[data-rte-image]",
    );
  };

  const insertNode = (node: HTMLElement, after?: HTMLElement | null) => {
    const { ref, selectionRef } = optionsRef.current;
    const root = ref.current;
    if (!root) return;

    if (after && root.contains(after)) {
      after.after(node);
      return;
    }

    const selection = root.ownerDocument.getSelection();
    const live =
      selection?.rangeCount &&
      root.contains(selection.getRangeAt(0).commonAncestorContainer)
        ? selection.getRangeAt(0)
        : null;

    const range =
      live?.cloneRange() ?? selectionRef.current?.cloneRange() ?? null;

    if (!range || !root.contains(range.commonAncestorContainer)) {
      const paragraph = root.ownerDocument.createElement("p");
      const br = root.ownerDocument.createElement("br");
      br.dataset.rteEmptyLine = "true";
      paragraph.appendChild(br);
      root.append(node, paragraph);
      return;
    }

    const startElement =
      range.startContainer.nodeType === 1
        ? (range.startContainer as Element)
        : range.startContainer.parentElement;

    const endElement =
      range.endContainer.nodeType === 1
        ? (range.endContainer as Element)
        : range.endContainer.parentElement;

    const cell = startElement?.closest<HTMLElement>("td,th");
    const endCell = endElement?.closest("td,th");
    const container = cell && root.contains(cell) ? cell : root;
    if (cell && endCell !== cell) range.collapse(true);

    range.deleteContents();
    let block =
      range.startContainer.nodeType === 1
        ? (range.startContainer as HTMLElement)
        : range.startContainer.parentElement;

    while (block && block.parentElement !== container && block !== container) {
      block = block.parentElement;
    }

    if (!block || block === container) {
      range.insertNode(node);
      if (container !== root) {
        const paragraph = root.ownerDocument.createElement("p");
        paragraph.innerHTML = '<br data-rte-empty-line="true">';
        node.after(paragraph);
        const caret = root.ownerDocument.createRange();
        caret.setStart(paragraph, 0);
        caret.collapse(true);
        root.focus({ preventScroll: true });
        selection?.removeAllRanges();
        selection?.addRange(caret);
        selectionRef.current = caret.cloneRange();
      }

      return;
    }

    const trailingRange = root.ownerDocument.createRange();
    trailingRange.setStart(range.startContainer, range.startOffset);
    trailingRange.setEnd(block, block.childNodes.length);
    const trailing = trailingRange.extractContents();
    const hasTrailing = !!(
      trailing.textContent || trailing.querySelector("img,br")
    );

    const next = hasTrailing
      ? (block.cloneNode(false) as HTMLElement)
      : root.ownerDocument.createElement("p");

    if (hasTrailing) next.append(trailing);
    else {
      const br = root.ownerDocument.createElement("br");
      br.dataset.rteEmptyLine = "true";
      next.appendChild(br);
    }

    block.after(node, next);
    if (!block.textContent && !block.querySelector("img,hr")) block.remove();
    const caret = root.ownerDocument.createRange();
    caret.setStart(next, 0);
    caret.collapse(true);
    root.focus({ preventScroll: true });
    selection?.removeAllRanges();
    selection?.addRange(caret);
    selectionRef.current = caret.cloneRange();
  };

  const insertImage = (src: string, alt?: string, caption?: string) => {
    if (!safeImageUrl(src)) return;

    const node = createImage({
      type: "image",
      src,
      ...(alt ? { alt } : {}),
      ...(caption ? { caption } : {}),
    });

    if (!node) return;

    insertNode(node);
    optionsRef.current.emit();
  };

  const uploadImages = (files: File[], target?: HTMLElement | null) => {
    const root = optionsRef.current.ref.current;
    const view = root?.ownerDocument.defaultView;
    if (!root || !view) return;

    let previous: HTMLElement | null = null;
    const images = files.filter((item) => item.type.startsWith("image/"));
    for (const file of target ? images.slice(0, 1) : images) {
      const document = root.ownerDocument;
      const placeholder = document.createElement("figure");
      placeholder.dataset.rteImageUpload = "true";
      placeholder.contentEditable = "false";
      Object.assign(placeholder.style, {
        position: "relative",
        margin: "0 auto",
        maxWidth: "100%",
        width: "fit-content",
      });

      const preview = document.createElement("img");
      const objectUrl = view.URL.createObjectURL(file);
      objectUrlsRef.current.add(objectUrl);
      preview.src = objectUrl;
      preview.alt = file.name;
      Object.assign(preview.style, {
        display: "block",
        maxWidth: "100%",
        height: "auto",
      });

      const status = document.createElement("div");
      Object.assign(status.style, {
        position: "absolute",
        left: "0.5rem",
        right: "0.5rem",
        bottom: "0.5rem",
        padding: "0.5rem",
        background: "rgba(0,0,0,.65)",
        color: "white",
        borderRadius: "0.375rem",
      });

      const label = document.createElement("span");
      const progress = document.createElement("progress");
      progress.max = 1;
      progress.value = 0;
      progress.style.width = "100%";
      status.append(label, progress);
      placeholder.append(preview, status);
      const format = new Intl.NumberFormat(optionsRef.current.locale, {
        style: "unit",
        unit: "byte",
        unitDisplay: "short",
        maximumFractionDigits: 0,
      });

      const updateProgress = (loaded: number, total: number) => {
        progress.max = total || file.size || 1;
        progress.value = Math.min(loaded, progress.max);
        label.textContent = optionsRef.current.progressText(
          format.format(loaded),
          format.format(total || file.size),
        );

        progress.setAttribute("aria-label", label.textContent);
      };

      updateProgress(0, file.size);
      const replacing = target && root.contains(target) ? target : null;
      const oldImage = replacing?.querySelector("img");
      const previousCaption =
        replacing?.querySelector("figcaption")?.textContent ?? "";

      const previousAlt = oldImage?.getAttribute("alt") ?? "";
      const previousTitle = oldImage?.getAttribute("title") ?? "";
      const previousLink = oldImage?.closest<HTMLAnchorElement>("a[href]");
      const previousLinkUrl = previousLink?.getAttribute("href") ?? "";
      const previousLinkTitle = previousLink?.getAttribute("title") ?? "";
      const previousLinkNewTab =
        previousLink?.getAttribute("target") === "_blank";

      const previousWidth = replacing?.style.width;
      const previousAlign = replacing?.dataset.rteImageAlign;
      if (replacing) {
        if (oldImage?.getAttribute("src")) {
          placeholder.dataset.rtePreviousSrc = oldImage.getAttribute("src")!;
        }

        if (previousCaption) {
          placeholder.dataset.rtePreviousCaption = previousCaption;
        }

        if (previousAlt) placeholder.dataset.rtePreviousAlt = previousAlt;
        if (previousTitle) placeholder.dataset.rtePreviousTitle = previousTitle;
        if (previousLinkUrl) {
          placeholder.dataset.rtePreviousLinkUrl = previousLinkUrl;
        }

        if (previousLinkTitle) {
          placeholder.dataset.rtePreviousLinkTitle = previousLinkTitle;
        }

        if (previousLinkNewTab) {
          placeholder.dataset.rtePreviousLinkNewTab = "true";
        }

        if (previousWidth && previousWidth !== "fit-content") {
          placeholder.dataset.rtePreviousWidth = previousWidth;
        }

        if (previousAlign) placeholder.dataset.rtePreviousAlign = previousAlign;

        replacing.replaceWith(placeholder);
        setSelectedImage(null);
      } else insertNode(placeholder, previous);

      previous = placeholder;

      const xhr = new view.XMLHttpRequest();
      uploadsRef.current.add(xhr);
      setUploading(true);
      optionsRef.current.onUploadingChange?.(true);
      xhr.upload.addEventListener("progress", (event) =>
        updateProgress(
          event.loaded,
          event.lengthComputable ? event.total : file.size,
        ),
      );

      xhr.addEventListener("load", () => {
        try {
          if (xhr.status < 200 || xhr.status >= 300) {
            throw new Error("upload failed");
          }

          const asset = JSON.parse(xhr.responseText) as {
            filename?: string;
            url?: string;
          };

          const src = optionsRef.current.usesAbsoluteUrl
            ? asset.url
            : asset.filename
              ? `/assets/${asset.filename}`
              : asset.url;

          if (!src || !safeImageUrl(src)) {
            throw new Error("invalid upload response");
          }

          const image = createImage({
            type: "image",
            src,
            ...(previousCaption ? { caption: previousCaption } : {}),
            ...(previousAlt ? { alt: previousAlt } : {}),
            ...(previousTitle ? { title: previousTitle } : {}),
            ...(previousLinkUrl ? { linkUrl: previousLinkUrl } : {}),
            ...(previousLinkTitle ? { linkTitle: previousLinkTitle } : {}),
            ...(previousLinkNewTab ? { linkNewTab: true } : {}),
            ...(previousWidth && previousWidth !== "fit-content"
              ? { width: previousWidth }
              : {}),
            ...(previousAlign ? { align: previousAlign } : {}),
          });

          if (image && root.isConnected && root.contains(placeholder)) {
            placeholder.replaceWith(image);
            const value = optionsRef.current.emit();
            if (value) optionsRef.current.onUploadComplete?.(value);
          }
        } catch {
          if (replacing && root.contains(placeholder)) {
            placeholder.replaceWith(replacing);
          } else placeholder.remove();

          optionsRef.current.onError();
        }
      });

      xhr.addEventListener("error", () => {
        if (replacing && root.contains(placeholder)) {
          placeholder.replaceWith(replacing);
        } else placeholder.remove();

        optionsRef.current.onError();
      });

      xhr.addEventListener("loadend", () => {
        uploadsRef.current.delete(xhr);
        view.URL.revokeObjectURL(objectUrl);
        objectUrlsRef.current.delete(objectUrl);
        if (!uploadsRef.current.size && mountedRef.current) {
          setUploading(false);
          optionsRef.current.onUploadingChange?.(false);
        }
      });

      xhr.open("POST", "/api/assets", true);
      const form = new view.FormData();
      form.append("file", file);
      xhr.send(form);
    }
  };

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const xhr of uploadsRef.current) xhr.abort();
      const view =
        optionsRef.current.ref.current?.ownerDocument.defaultView ?? window;

      for (const url of objectUrlsRef.current) view.URL.revokeObjectURL(url);
      objectUrlsRef.current.clear();
    };
  }, []);

  React.useEffect(() => {
    const root = optionsRef.current.ref.current;
    const wrapper = root?.parentElement;
    const view = root?.ownerDocument.defaultView;
    if (!root || !wrapper || !view || !selectedImage) {
      setImagePosition(null);
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      if (!root.contains(selectedImage)) {
        setSelectedImage(null);
        return;
      }

      const rect = selectedImage.getBoundingClientRect();
      const outer = wrapper.getBoundingClientRect();
      const sx = outer.width / wrapper.offsetWidth || 1;
      const sy = outer.height / wrapper.offsetHeight || 1;
      const host = optionsRef.current.portalElement;
      const position = host
        ? positionInPortalHost(rect, host, view, rect.height + 6)
        : {
            top: rect.bottom - outer.top + 6,
            left: rect.left - outer.left + rect.width / 2,
          };

      setImagePosition({
        top: (rect.top - outer.top) / sy,
        left: (rect.left - outer.left) / sx,
        width: rect.width / sx,
        height: rect.height / sy,
        toolbarTop: position.top,
        toolbarLeft: position.left,
      });
    };

    const schedule = () => {
      if (!frame) frame = view.requestAnimationFrame(update);
    };

    const hostView =
      optionsRef.current.portalElement?.ownerDocument.defaultView ?? view;

    let popupFrame = 0;
    const onScroll = (event: Event) => {
      schedule();
      if (!event.isTrusted) return;

      if (popupFrame) hostView.cancelAnimationFrame(popupFrame);
      popupFrame = hostView.requestAnimationFrame(() => {
        hostView.dispatchEvent(new hostView.Event("scroll"));
      });
    };

    const observer = view.ResizeObserver
      ? new view.ResizeObserver(schedule)
      : null;

    observer?.observe(selectedImage);
    const imageElement = selectedImage.querySelector("img");
    imageElement?.addEventListener("load", schedule);
    view.addEventListener("scroll", onScroll, true);
    view.addEventListener("resize", schedule);
    update();
    return () => {
      if (frame) view.cancelAnimationFrame(frame);
      if (popupFrame) hostView.cancelAnimationFrame(popupFrame);
      observer?.disconnect();
      imageElement?.removeEventListener("load", schedule);
      view.removeEventListener("scroll", onScroll, true);
      view.removeEventListener("resize", schedule);
    };
  }, [selectedImage, options.portalElement, alignmentVersion]);

  const alignImage = (alignment: "left" | "center" | "right") => {
    if (!selectedImage) return;

    selectedImage.dataset.rteImageAlign = alignment;
    selectedImage.style.margin =
      alignment === "left"
        ? "0 auto 0 0"
        : alignment === "right"
          ? "0 0 0 auto"
          : "0 auto";

    setAlignmentVersion((version) => version + 1);
    optionsRef.current.emit();
  };

  const updateImage = (src: string, caption?: string, alt?: string) => {
    if (!selectedImage || !safeImageUrl(src)) return;

    const image = selectedImage.querySelector("img");
    if (!image) return;

    image.setAttribute("src", src);
    image.setAttribute("alt", alt || caption || "");
    let captionElement = selectedImage.querySelector("figcaption");
    if (caption) {
      if (!captionElement) {
        captionElement =
          selectedImage.ownerDocument.createElement("figcaption");

        captionElement.dataset.rteImageCaption = "true";
        Object.assign(captionElement.style, {
          marginTop: "0.5rem",
          textAlign: "center",
          userSelect: "none",
        });

        selectedImage.appendChild(captionElement);
      }

      captionElement.textContent = caption;
    } else captionElement?.remove();

    optionsRef.current.emit();
  };

  const resizeImage = (event: React.PointerEvent, side: "left" | "right") => {
    const root = optionsRef.current.ref.current;
    const image = selectedImage;
    const view = root?.ownerDocument.defaultView;
    if (!root || !image || !view) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const scale = root.getBoundingClientRect().width / root.offsetWidth || 1;
    const start = image.getBoundingClientRect().width / scale;
    const move = (e: PointerEvent) => {
      image.style.width = `${Math.max(48, Math.min(root.clientWidth, start + ((e.clientX - startX) * (side === "right" ? 1 : -1)) / scale))}px`;
    };

    const up = () => {
      view.removeEventListener("pointermove", move);
      view.removeEventListener("pointerup", up);
      view.removeEventListener("pointercancel", up);
      optionsRef.current.emit();
    };

    view.addEventListener("pointermove", move);
    view.addEventListener("pointerup", up);
    view.addEventListener("pointercancel", up);
  };

  const resizeImageBy = (delta: number) => {
    const root = optionsRef.current.ref.current;
    if (!root || !selectedImage) return;

    const scale = root.getBoundingClientRect().width / root.offsetWidth || 1;
    const current = selectedImage.getBoundingClientRect().width / scale;
    selectedImage.style.width = `${Math.max(48, Math.min(root.clientWidth, current + delta))}px`;
    optionsRef.current.emit();
  };

  return {
    uploading,
    imageOpen,
    setImageOpen,
    imageAssetOpen,
    setImageAssetOpen,
    selectedImage,
    setSelectedImage,
    imagePosition,
    imageActionRef,
    imagePopoverRef,
    insertImage,
    uploadImages,
    updateImage,
    alignImage,
    resizeImage,
    resizeImageBy,
  };
}
