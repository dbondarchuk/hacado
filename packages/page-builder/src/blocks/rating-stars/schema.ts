import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  fillStyle,
  getAllStylesWithAdditionalStyles,
  getStylesSchema,
} from "@hacado/page-builder-base/style/definitions";
import { Prettify } from "@hacado/types/utils";
import * as z from "zod";

const styleDefinitions = getAllStylesWithAdditionalStyles({
  fill: fillStyle,
});

const zStyles = getStylesSchema(styleDefinitions);

const zNumberOrTemplate = z
  .union([z.number(), z.string()])
  .optional()
  .nullable();

export const RatingStarsPropsSchema = z.object({
  props: z
    .object({
      rating: zNumberOrTemplate.describe(
        "Filled rating, 0 to totalStars. Number or Mustache such as {{ review.rating }}.",
      ),
      totalStars: zNumberOrTemplate.describe(
        "Scale size, typically 5 (max 10). Number or Mustache expression.",
      ),
      showUnfilledStars: z
        .boolean()
        .optional()
        .nullable()
        .describe(
          "When true, also render empty stars up to totalStars. When false, render only filled stars (including a partial last star).",
        ),
    })
    .optional()
    .nullable()
    .describe("Block configuration props"),
  style: zStyles.describe(
    "Optional responsive styles applied to each star. Keys must be from this block's supportedStyles; use getStyleSchema for value shapes.",
  ),
});

export type RatingStarsProps = Prettify<z.infer<typeof RatingStarsPropsSchema>>;
export type RatingStarsReaderProps = BaseReaderBlockProps<any> &
  RatingStarsProps;

export { RatingStarsPropsDefaults } from "./defaults";
