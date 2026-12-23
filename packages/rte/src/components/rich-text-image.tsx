"use client";

import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@hacado/ui/dialog";
import { ImageZoom } from "@hacado/ui/image-zoom";
import { buildPublicAssetSrcSet } from "@hacado/utils/file";
import { X, ZoomIn } from "lucide-react";

/** A public rich-text image, including a separate zoom action for linked images. */
export function RichTextImage({
  src,
  alt,
  title,
  width,
  linkUrl,
  linkTitle,
  linkNewTab,
}: {
  src: string;
  alt: string;
  title?: string;
  width?: number | string;
  linkUrl?: string;
  linkTitle?: string;
  linkNewTab?: boolean;
}) {
  const t = useI18n("ui");
  const srcSet = buildPublicAssetSrcSet(src);
  const size =
    typeof width === "number"
      ? `${width}px`
      : typeof width === "string" && /^\d+(?:\.\d+)?px$/.test(width)
        ? width
        : "48rem";

  const image = (
    <img
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? `(max-width: 768px) 100vw, ${size}` : undefined}
      alt={alt}
      title={title}
      loading="lazy"
      decoding="async"
      draggable={false}
      style={{
        display: "block",
        width: "100%",
        height: "auto",
        maxWidth: "100%",
      }}
    />
  );

  return (
    <Dialog>
      {linkUrl ? (
        <div style={{ position: "relative", maxWidth: "100%" }}>
          <a
            href={linkUrl}
            title={linkTitle}
            target={linkNewTab ? "_blank" : undefined}
            rel={linkNewTab ? "noopener noreferrer" : undefined}
          >
            {image}
          </a>
          <DialogTrigger asChild>
            <button
              type="button"
              aria-label={t("imageZoom.zoomIn")}
              style={{
                position: "absolute",
                top: "0.5rem",
                right: "0.5rem",
                display: "grid",
                placeItems: "center",
                width: "2rem",
                height: "2rem",
                border: 0,
                borderRadius: "0.375rem",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                cursor: "zoom-in",
              }}
            >
              <ZoomIn size={16} aria-hidden="true" />
            </button>
          </DialogTrigger>
        </div>
      ) : (
        <DialogTrigger asChild>
          <button
            type="button"
            aria-label={t("imageZoom.zoomIn")}
            style={{
              display: "block",
              width: "100%",
              padding: 0,
              border: 0,
              background: "transparent",
              cursor: "zoom-in",
            }}
          >
            {image}
          </button>
        </DialogTrigger>
      )}
      <DialogContent
        data-image-preview-dialog=""
        aria-describedby={undefined}
        className="max-w-7xl border-0 bg-transparent p-0 shadow-none"
        noClose
      >
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("common.close")}
            className="absolute right-4 top-4 z-10 size-8"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </DialogClose>
        <DialogTitle className="sr-only">
          {alt || t("imageZoom.zoomIn")}
        </DialogTitle>
        <div className="relative h-[calc(100vh-220px)] w-full overflow-clip rounded-md bg-transparent shadow-none">
          <ImageZoom src={src} alt={alt} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
