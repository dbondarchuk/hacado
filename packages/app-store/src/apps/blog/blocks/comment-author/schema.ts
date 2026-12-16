import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  ALL_STYLES,
  getStylesSchema,
} from "@hacado/page-builder-base/style/definitions";
import * as z from "zod";

export const styles = ALL_STYLES;
export const zStyles = getStylesSchema(styles);

export const BlogCommentAuthorPropsSchema = z.object({
  props: z
    .object({})
    .optional()
    .nullable()
    .describe("Block configuration props"),
  style: zStyles.describe(
    "Optional responsive styles for layout, spacing, colors, and typography.",
  ),
});

export type BlogCommentAuthorProps = z.infer<
  typeof BlogCommentAuthorPropsSchema
>;

export type BlogCommentAuthorReaderProps = BaseReaderBlockProps<any> &
  BlogCommentAuthorProps;

export const BlogCommentAuthorPropsDefaults = {
  props: {},
  style: {},
} as const satisfies BlogCommentAuthorProps;
