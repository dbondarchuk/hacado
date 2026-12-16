import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  ALL_STYLES,
  getStylesSchema,
} from "@hacado/page-builder-base/style/definitions";
import * as z from "zod";

export const styles = ALL_STYLES;
export const zStyles = getStylesSchema(styles);

export const BlogCommentsContainerPropsSchema = z.object({
  style: zStyles.describe(
    "Optional responsive styles for layout, spacing, colors, and typography.",
  ),
  props: z
    .object({
      children: z
        .array(z.any())
        .describe("Nested comment blocks for the current page of comments."),
      commentsPerPage: z
        .number()
        .optional()
        .describe("Number of comments shown per page."),
      sort: z
        .enum(["newest", "oldest"])
        .optional()
        .describe("Default sort order for comments."),
    })
    .describe("Block configuration props"),
});

export type BlogCommentsContainerProps = z.infer<
  typeof BlogCommentsContainerPropsSchema
>;

export type BlogCommentsContainerReaderProps = BaseReaderBlockProps<any> &
  BlogCommentsContainerProps & { appId?: string };

export const BlogCommentsContainerPropsDefaults = {
  style: {
    padding: [
      {
        value: {
          top: { value: 1, unit: "rem" },
          bottom: { value: 1, unit: "rem" },
          left: { value: 0, unit: "rem" },
          right: { value: 0, unit: "rem" },
        },
      },
    ],
    display: [{ value: "flex" }],
    flexDirection: [{ value: "column" }],
    width: [{ value: { value: 100, unit: "%" } }],
    gap: [{ value: { value: 1, unit: "rem" } }],
  },
  props: {
    children: [],
    commentsPerPage: 10,
    sort: "newest",
  },
} as const satisfies BlogCommentsContainerProps;
