"use client";

import { forwardRef, useEffect, useState } from "react";
import { useLightboxImage } from "../lightbox/context";
import { Video, VideoElementProps } from "../video/video";

type MediaVideoProps = VideoElementProps & {
  className?: string;
  id?: string;
  onClick?: (e: React.MouseEvent<HTMLVideoElement>) => void;
};

/**
 * Renders a video and, when inside a Lightbox, registers the poster (or video
 * URL as a last resort) so gallery navigation includes this item.
 */
export const MediaVideo = forwardRef<HTMLVideoElement, MediaVideoProps>(
  ({ className, id, onClick, ...videoProps }, ref) => {
    const lightbox = useLightboxImage();
    const [imageId, setImageId] = useState<string | null>(null);
    const registerSrc = videoProps.poster || videoProps.src || "";

    useEffect(() => {
      if (!lightbox || !registerSrc) return;

      const registeredId = lightbox.registerImage(
        registerSrc,
        videoProps.poster ? "Video" : "",
      );

      setImageId(registeredId);

      return () => {
        lightbox.unregisterImage(registeredId);
        setImageId(null);
      };
    }, [lightbox, registerSrc, videoProps.poster]);

    return (
      <Video
        {...videoProps}
        className={className}
        id={id}
        ref={ref}
        onClick={(e) => {
          onClick?.(e);

          if (lightbox && imageId && registerSrc) {
            lightbox.openLightbox(imageId);
            e.preventDefault();
          }
        }}
      />
    );
  },
);

MediaVideo.displayName = "MediaVideo";
