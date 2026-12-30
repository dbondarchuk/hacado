import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { RatingStarsView } from "./rating-stars";
import { RatingStarsReaderProps } from "./schema";
import { styles } from "./styles";
import { getDefaults } from "./styles.default";

export const RatingStarsReader = ({
  props,
  style,
  block,
}: RatingStarsReaderProps) => {
  const className = generateClassName();
  const defaults = getDefaults({ props, style }, false);
  const base = block.base;

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style}
        defaults={defaults}
      />
      <RatingStarsView
        props={props}
        starClassName={className}
        className={cn(base?.className)}
        id={base?.id}
      />
    </>
  );
};
