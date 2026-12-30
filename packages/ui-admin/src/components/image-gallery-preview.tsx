"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@hacado/ui/carousel";
import { cn } from "@hacado/ui/cn";
import { Dialog, DialogContent, DialogTitle } from "@hacado/ui/dialog";
import { ImageZoom } from "@hacado/ui/image-zoom";
import React from "react";

export type ImageGalleryPreviewItem = {
  src: string;
  alt?: string;
};

export function ImageGalleryPreview({
  images,
  className,
  thumbnailClassName,
  showAltAsDescription,
}: {
  images: ImageGalleryPreviewItem[];
  className?: string;
  thumbnailClassName?: string;
  showAltAsDescription?: boolean;
}) {
  const [openIndex, setOpenIndex] = React.useState<number | null>(null);
  const open = openIndex != null;
  const showCarousel = images.length > 1;
  const active = openIndex != null ? images[openIndex] : undefined;

  if (images.length === 0) {
    return null;
  }

  return (
    <>
      <div className={cn("flex flex-wrap gap-2", className)}>
        {images.map((image, index) => (
          <button
            key={`${image.src}-${index}`}
            type="button"
            className="size-16 shrink-0 overflow-hidden rounded-md bg-muted"
            onClick={() => setOpenIndex(index)}
          >
            <img
              src={image.src}
              alt={image.alt ?? ""}
              className={cn(
                "size-16 cursor-zoom-in object-cover",
                thumbnailClassName,
              )}
            />
          </button>
        ))}
      </div>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setOpenIndex(null);
        }}
      >
        <DialogContent
          data-image-preview-dialog=""
          aria-describedby={undefined}
          className="z-[110] max-w-7xl border-0 bg-transparent p-0 shadow-none"
          closeClassName="bg-background"
        >
          <DialogTitle className="sr-only">{active?.alt ?? ""}</DialogTitle>
          {open && active ? (
            showCarousel ? (
              <Carousel
                key={openIndex}
                className="w-full"
                opts={{
                  loop: true,
                  align: "center",
                  startIndex: openIndex ?? 0,
                }}
              >
                <CarouselContent>
                  {images.map((image, index) => (
                    <CarouselItem key={`${image.src}-${index}`}>
                      <div className="flex flex-col gap-2 justify-center h-full max-h-lvh">
                        <div className="relative h-[calc(100vh-220px)] w-full overflow-clip rounded-md bg-transparent shadow-none">
                          <ImageZoom src={image.src} alt={image.alt ?? ""} />
                        </div>
                        {showAltAsDescription && image.alt && (
                          <div className="text-background text-center">
                            {image.alt}
                          </div>
                        )}
                      </div>
                    </CarouselItem>
                  ))}
                </CarouselContent>
                <CarouselPrevious className="left-2 border-0 bg-background" />
                <CarouselNext className="right-2 border-0 bg-background" />
              </Carousel>
            ) : (
              <div className="relative h-[calc(100vh-220px)] w-full overflow-clip rounded-md bg-transparent shadow-none">
                <ImageZoom src={active.src} alt={active.alt ?? ""} />
              </div>
            )
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
