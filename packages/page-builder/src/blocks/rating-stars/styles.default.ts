import type { DefaultCSSProperties } from "@hacado/page-builder-base/style";
import type { RatingStarsProps } from "./schema";
import type { RatingStarsStylesSchema } from "./styles";

export const getDefaults = (
  _props: RatingStarsProps,
  _isEditor?: boolean,
): DefaultCSSProperties<RatingStarsStylesSchema> => {
  return {
    display: "inline-block",
  };
};
