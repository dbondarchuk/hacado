"use client";

import { useCurrentBlock, useEditorArgs } from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { BlockStyle, useClassName } from "@hacado/page-builder-base/helpers";
import { cn } from "@hacado/ui/cn";
import { template } from "@hacado/utils/string";
import { Ref } from "react";
import { ImageLightbox } from "../image/image-lightbox";
import { hasOwnHeight, PendingSkeleton } from "../pending-skeleton";
import { MediaVideo } from "./media-video";
import { MediaProps, MediaPropsDefaults, resolveMediaType } from "./schema";
import { styles } from "./styles";
import { getDefaults } from "./styles.default";

export const MediaEditor = ({
  props,
  style,
  isPending,
}: MediaProps & { isPending?: boolean }) => {
  const currentBlock = useCurrentBlock<MediaProps>();
  const overlayProps = useBlockEditor(currentBlock.id);
  const args = useEditorArgs();
  const className = useClassName();
  const base = currentBlock.base;
  const baseProps = {
    ...MediaPropsDefaults.props,
    ...(currentBlock.data?.props ?? {}),
    ...(props ?? {}),
  };

  const resolvedType = resolveMediaType(
    template(baseProps.type ?? "photo", args, true),
  );

  const src = template(baseProps.src ?? "", args, true);
  const alt = template(baseProps.alt ?? "", args, true);
  const poster = template(baseProps.poster ?? "", args, true) || null;
  const blockStyle = style ?? currentBlock.data?.style;
  const defaults = getDefaults(
    { props: { ...baseProps, type: resolvedType }, style: blockStyle },
    true,
  );

  const renderMedia = () => {
    if (isPending) {
      return (
        <PendingSkeleton
          className={cn(
            className,
            base?.className,
            !hasOwnHeight(blockStyle) && "aspect-square",
          )}
          id={base?.id}
          ref={overlayProps.ref as Ref<HTMLDivElement>}
          onClick={overlayProps.onClick}
        />
      );
    }

    if (resolvedType === "video") {
      return (
        <MediaVideo
          src={src}
          poster={poster}
          controls={baseProps.controls}
          autoplay={baseProps.autoplay}
          loop={baseProps.loop}
          muted={baseProps.muted}
          preload={baseProps.preload}
          ref={overlayProps.ref as Ref<HTMLVideoElement>}
          onClick={overlayProps.onClick}
          className={cn(className, base?.className)}
          id={base?.id}
        />
      );
    }

    return (
      <ImageLightbox
        alt={alt}
        src={src}
        className={cn(className, base?.className)}
        id={base?.id}
        ref={overlayProps.ref as Ref<HTMLImageElement>}
        onClick={overlayProps.onClick}
      />
    );
  };

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={blockStyle}
        defaults={defaults}
        isEditor
      />
      {renderMedia()}
    </>
  );
};
