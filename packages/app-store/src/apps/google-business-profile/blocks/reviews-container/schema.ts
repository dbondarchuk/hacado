import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  ALL_STYLES,
  getStylesSchema,
} from "@hacado/page-builder-base/style/definitions";
import { asOptionalField } from "@hacado/types/utils";
import * as z from "zod";

export const styles = ALL_STYLES;
export const zStyles = getStylesSchema(styles);

export const GoogleReviewsContainerPropsSchema = z.object({
  style: zStyles.describe(
    "Optional responsive styles for layout, spacing, colors, and typography.",
  ),
  props: z
    .object({
      children: z
        .array(z.any())
        .describe(
          "Nested blocks. Repeatable children expand once per Google review.",
        ),
      take: z
        .number()
        .int()
        .min(1)
        .max(20)
        .optional()
        .describe("How many reviews to show (1-20)."),
      sort: z
        .enum(["newest", "highest"])
        .optional()
        .describe("Sort order for reviews."),
      fiveStarOnly: z
        .boolean()
        .optional()
        .describe("When true, only include 5-star reviews."),
      withTextOnly: z
        .boolean()
        .optional()
        .describe("When true, only include reviews that have comment text."),
      generateJsonLd: z
        .boolean()
        .optional()
        .describe(
          "When true, emit LocalBusiness JSON-LD with Google aggregate rating and the reviews shown on the page.",
        ),
      arrayName: asOptionalField(
        z
          .string()
          .regex(
            /^[a-zA-Z_$][a-zA-Z_$0-9]*$/,
            "app_google-business-profile_admin.block.arrayName.label",
          ),
      ).describe(
        "Name of the reviews array on args (for example reviews). Repeatable value matches this; each item is still review.",
      ),
    })
    .describe("Block configuration props"),
});

export type GoogleReviewsContainerProps = z.infer<
  typeof GoogleReviewsContainerPropsSchema
>;

export type GoogleReviewsContainerReaderProps = BaseReaderBlockProps<any> &
  GoogleReviewsContainerProps & { appId?: string };

export const GoogleReviewsContainerPropsDefaults = {
  style: {
    display: [{ value: "flex" }],
    flexDirection: [{ value: "column" }],
    width: [{ value: { value: 100, unit: "%" } }],
    gap: [{ value: { value: 1, unit: "rem" } }],
  },
  props: {
    children: [],
    take: 6,
    sort: "newest" as const,
    fiveStarOnly: false,
    withTextOnly: false,
    generateJsonLd: true,
    arrayName: "reviews",
  },
} as const satisfies GoogleReviewsContainerProps;
