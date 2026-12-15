"use client";

import { cn } from "@hacado/ui/cn";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@hacado/ui/dialog";
import { ImageZoom } from "@hacado/ui/image-zoom";
import { forwardRef, type ComponentPropsWithoutRef } from "react";

export const ImagePreview = forwardRef<
  HTMLImageElement,
  ComponentPropsWithoutRef<"img">
>(({ src, alt = "", className, onKeyDown, ...props }, ref) => (
  <Dialog>
    <DialogTrigger asChild>
      <img
        {...props}
        ref={ref}
        src={src}
        alt={alt}
        role={props.role ?? "button"}
        tabIndex={props.tabIndex ?? 0}
        className={cn("cursor-zoom-in", className)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (
            !event.defaultPrevented &&
            (event.key === "Enter" || event.key === " ")
          ) {
            event.preventDefault();
            event.currentTarget.click();
          }
        }}
      />
    </DialogTrigger>
    <DialogContent
      data-image-preview-dialog=""
      aria-describedby={undefined}
      className="z-[110] max-w-7xl border-0 bg-transparent p-0 shadow-none"
      closeClassName="bg-background"
    >
      <DialogTitle className="sr-only">{alt}</DialogTitle>
      <div className="relative h-[calc(100vh-220px)] w-full overflow-clip rounded-md bg-transparent shadow-none">
        {typeof src === "string" ? <ImageZoom src={src} alt={alt} /> : null}
      </div>
    </DialogContent>
  </Dialog>
));

ImagePreview.displayName = "ImagePreview";
