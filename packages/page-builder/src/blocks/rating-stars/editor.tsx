"use client";

import { useCurrentBlock } from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { BlockStyle, useClassName } from "@hacado/page-builder-base/helpers";
import { cn } from "@hacado/ui/cn";
import { RatingStarsView } from "./rating-stars";
import { RatingStarsProps } from "./schema";
import { styles } from "./styles";
import { getDefaults } from "./styles.default";

export const RatingStarsEditor = ({ props, style }: RatingStarsProps) => {
  const currentBlock = useCurrentBlock<RatingStarsProps>();
  const overlayProps = useBlockEditor(currentBlock.id);
  const className = useClassName();
  const defaults = getDefaults({ props, style }, true);
  const base = currentBlock?.base;

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style}
        defaults={defaults}
        isEditor
      />
      <RatingStarsView
        props={props}
        starClassName={className}
        className={cn(base?.className)}
        id={base?.id}
        {...overlayProps}
      />
    </>
  );
};
