import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { forwardRef } from "react";
import { hasOwnHeight, PendingSkeleton } from "../pending-skeleton";
import { ImageLightbox } from "./image-lightbox";
import { ImageReaderProps } from "./schema";
import { styles } from "./styles";
import { getDefaults } from "./styles.default";

export const Image = forwardRef<
  HTMLImageElement | HTMLAnchorElement,
  Pick<ImageReaderProps, "style" | "props" | "block" | "isPending"> & {
    onClick?: (e: React.MouseEvent) => void;
    isEditor?: boolean;
  }
>(({ style, props, block, onClick, isEditor, isPending }, ref) => {
  const linkHref = props?.linkHref;

  const className = generateClassName();
  const base = block.base;
  const defaults = getDefaults({ props, style }, false);

  if (isPending) {
    return (
      <>
        <BlockStyle
          name={className}
          styleDefinitions={styles}
          styles={style}
          defaults={defaults}
          isEditor={false}
        />
        <PendingSkeleton
          className={cn(
            className,
            base?.className,
            !hasOwnHeight(style) && "aspect-square",
          )}
          id={base?.id}
          ref={ref as React.Ref<HTMLDivElement>}
          onClick={onClick}
        />
      </>
    );
  }

  const imageElement = (
    <ImageLightbox
      alt={props?.alt ?? ""}
      src={props?.src ?? ""}
      className={cn(className, base?.className)}
      id={base?.id}
      ref={!linkHref ? (ref as any) : undefined}
      onClick={onClick}
    />
  );

  const element =
    isEditor || !linkHref ? (
      imageElement
    ) : (
      <a
        href={linkHref}
        style={{ textDecoration: "none", display: "block" }}
        ref={ref as any}
      >
        {imageElement}
      </a>
    );

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style}
        defaults={defaults}
        isEditor={false}
      />
      {element}
    </>
  );
});
