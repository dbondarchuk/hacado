import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  ALL_STYLES,
  COLORS,
  getStylesSchema,
} from "@hacado/page-builder-base/style/definitions";
import { Prettify } from "@hacado/types/utils";
import * as z from "zod";

export const styles = ALL_STYLES;
export const zStyles = getStylesSchema(styles);

export const BlogPostNavigationButtonDirection = z
  .enum(["prev", "next"])
  .describe("Which adjacent post the navigation button links to.");

export const BlogPostNavigationButtonPropsSchema = z.object({
  props: z
    .object({
      direction: BlogPostNavigationButtonDirection,
    })
    .optional()
    .nullable()
    .describe("Block configuration props"),
  style: zStyles.describe(
    "Optional responsive styles for layout, spacing, colors, and typography.",
  ),
});

export type BlogPostNavigationButtonProps = Prettify<
  z.infer<typeof BlogPostNavigationButtonPropsSchema>
>;

export type BlogPostNavigationButtonReaderProps = BaseReaderBlockProps<any> &
  BlogPostNavigationButtonProps;

export const BlogPostNavigationButtonPropsDefaults = {
  props: {
    direction: "prev" as const,
  },
  style: {
    color: [
      {
        value: COLORS["primary-foreground"].value,
      },
    ],
    padding: [
      {
        value: {
          top: { value: 0.75, unit: "rem" },
          right: { value: 1.5, unit: "rem" },
          bottom: { value: 0.75, unit: "rem" },
          left: { value: 1.5, unit: "rem" },
        },
      },
    ],
    backgroundColor: [
      {
        value: COLORS["primary"].value,
      },
    ],
    filter: [
      {
        value: "brightness(1.1)",
        state: [
          { state: "hover", target: { type: "self" } },
          { state: "focus", target: { type: "self" } },
          { state: "active", target: { type: "self" } },
        ],
      },
    ],
    transition: [
      {
        value: "all 0.3s ease",
      },
    ],
    fontSize: [
      {
        value: {
          value: 1,
          unit: "rem",
        },
      },
    ],
    fontWeight: [
      {
        value: "normal",
      },
    ],
    textAlign: [
      {
        value: "center",
      },
    ],
    display: [
      {
        value: "inline-flex",
      },
    ],
  },
} as const satisfies BlogPostNavigationButtonProps;
