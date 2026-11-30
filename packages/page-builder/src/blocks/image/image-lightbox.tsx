"use client";

import { cn } from "@hacado/ui/cn";
import { buildPublicAssetSrcSet } from "@hacado/utils/file";
import { forwardRef, useCallback, useEffect, useMemo, useState } from "react";
import { useLightboxImage } from "../lightbox/context";

export const ImageLightbox = forwardRef<
  HTMLImageElement,
  {
    src: string;
    alt?: string;
    className?: string;
    id?: string;
    onClick?: (e: React.MouseEvent) => void;
    fetchPriority?: "high" | "low" | "auto";
    loading?: "lazy" | "eager";
  }
>(
  (
    { src, alt, className, id, onClick, fetchPriority, loading = "lazy" },
    ref,
  ) => {
    const lightbox = useLightboxImage();
    const [imageId, setImageId] = useState<string | null>(null);
    const srcSet = useMemo(() => buildPublicAssetSrcSet(src), [src]);

    const handleClick = useCallback(
      (e: React.MouseEvent<HTMLImageElement>) => {
        onClick?.(e);
        if (lightbox && src && imageId) {
          lightbox.openLightbox(imageId);
          e.preventDefault();
        }
      },
      [lightbox, src, imageId, onClick],
    );

    useEffect(() => {
      if (lightbox && src) {
        const registeredId = lightbox.registerImage(src, alt ?? "");
        setImageId(registeredId);
        return () => {
          lightbox.unregisterImage(registeredId);
          setImageId(null);
        };
      }
    }, [lightbox, src, alt]);

    return (
      <img
        alt={alt ?? ""}
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? "auto, 100vw" : undefined}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        className={cn(className, lightbox ? "cursor-pointer" : "")}
        id={id}
        ref={ref}
        onClick={handleClick}
      />
    );
  },
);
