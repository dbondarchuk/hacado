import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  ALL_STYLES,
  getStylesSchema,
} from "@hacado/page-builder-base/style/definitions";
import * as z from "zod";

export const styles = ALL_STYLES;
export const zStyles = getStylesSchema(styles);

export const BlogPostsContainerPropsSchema = z.object({
  style: zStyles.describe(
    "Optional responsive styles for layout, spacing, colors, and typography.",
  ),
  props: z
    .object({
      children: z
        .array(z.any())
        .describe("Nested post card blocks for the current page."),
      postsPerPage: z
        .number()
        .optional()
        .describe("Number of blog posts shown per page."),
    })
    .describe("Block configuration props"),
});

export type BlogPostsContainerProps = z.infer<
  typeof BlogPostsContainerPropsSchema
>;

export type BlogPostsContainerReaderProps = BaseReaderBlockProps<any> &
  BlogPostsContainerProps & { appId?: string };

export const BlogPostsContainerPropsDefaults = {
  style: {
    padding: [
      {
        value: {
          top: { value: 1, unit: "rem" },
          bottom: { value: 1, unit: "rem" },
          left: { value: 1.5, unit: "rem" },
          right: { value: 1.5, unit: "rem" },
        },
      },
    ],
    display: [
      {
        value: "flex",
      },
    ],
    flexDirection: [
      {
        value: "column",
      },
    ],
    width: [
      {
        value: { value: 100, unit: "%" },
      },
    ],
    gap: [
      {
        value: {
          value: 1,
          unit: "rem",
        },
      },
    ],
  },
  props: {
    children: [],
    postsPerPage: 10,
  },
} as const satisfies BlogPostsContainerProps;
