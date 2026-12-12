import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { ImageLightbox } from "../image/image-lightbox";
import { hasOwnHeight, PendingSkeleton } from "../pending-skeleton";
import { MediaVideo } from "./media-video";
import {
  MediaPropsDefaults,
  MediaReaderProps,
  resolveMediaType,
} from "./schema";
import { styles } from "./styles";
import { getDefaults } from "./styles.default";

export const MediaReader = ({
  style,
  props,
  block,
  isEditor,
  isPending,
}: MediaReaderProps & { isEditor?: boolean }) => {
  const className = generateClassName();
  const base = block?.base;
  const safeProps = {
    ...MediaPropsDefaults.props,
    ...(props ?? {}),
  };

  const mediaType = resolveMediaType(safeProps.type);
  const defaults = getDefaults({ props: safeProps, style }, false);

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style}
        defaults={defaults}
        isEditor={false}
      />
      {isPending ? (
        <PendingSkeleton
          className={cn(
            className,
            base?.className,
            !hasOwnHeight(style) && "aspect-square",
          )}
          id={base?.id}
        />
      ) : mediaType === "video" ? (
        <MediaVideo
          src={safeProps.src}
          poster={safeProps.poster}
          controls={safeProps.controls}
          autoplay={safeProps.autoplay}
          loop={safeProps.loop}
          muted={safeProps.muted}
          preload={safeProps.preload}
          className={cn(className, base?.className)}
          id={base?.id}
        />
      ) : (
        (() => {
          const linkHref = safeProps.linkHref;
          const image = (
            <ImageLightbox
              alt={safeProps.alt ?? ""}
              src={safeProps.src ?? ""}
              className={cn(className, base?.className)}
              id={base?.id}
            />
          );

          if (isEditor || !linkHref) {
            return image;
          }

          return (
            <a
              href={linkHref}
              style={{
                textDecoration: "none",
                display: "block",
                width: "100%",
              }}
            >
              {image}
            </a>
          );
        })()
      )}
    </>
  );
};
