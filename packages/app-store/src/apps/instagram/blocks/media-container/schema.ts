import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  ALL_STYLES,
  getStylesSchema,
} from "@hacado/page-builder-base/style/definitions";
import { asOptionalField } from "@hacado/types/utils";
import * as z from "zod";

export const styles = ALL_STYLES;
export const zStyles = getStylesSchema(styles);

export const InstagramMediaContainerPropsSchema = z.object({
  style: zStyles.describe(
    "Optional responsive styles for layout, spacing, colors, and typography.",
  ),
  props: z
    .object({
      children: z
        .array(z.any())
        .describe(
          "Nested blocks. Repeatable children expand once per Instagram media item.",
        ),
      take: z
        .number()
        .int()
        .min(1)
        .max(20)
        .optional()
        .describe("How many media items to show (1-20)."),
      sort: z
        .enum(["newest", "oldest", "mostLiked"])
        .optional()
        .describe("Sort order for media items."),
      mediaType: z
        .enum(["both", "photo", "video"])
        .optional()
        .describe("Filter by media type."),
      query: asOptionalField(z.string()).describe(
        "Optional caption filter. Plain text or #hashtag.",
      ),
      carousel: z
        .enum(["slides", "cover"])
        .optional()
        .describe("How carousel albums expand."),
      videoDisplay: z
        .enum(["video", "poster"])
        .optional()
        .describe(
          'How videos show: "video" plays them, "poster" shows their cover image as a photo. Display only; mediaType still filters by the original type.',
        ),
      itemName: asOptionalField(
        z
          .string()
          .regex(
            /^[a-zA-Z_$][a-zA-Z_$0-9]*$/,
            "app_instagram_admin.block.itemName.label",
          ),
      ).describe("Variable name for each media item inside the loop body"),
    })
    .describe("Block configuration props"),
});

export type InstagramMediaContainerProps = z.infer<
  typeof InstagramMediaContainerPropsSchema
>;

export type InstagramMediaContainerReaderProps = BaseReaderBlockProps<any> &
  InstagramMediaContainerProps & { appId?: string };

export const InstagramMediaContainerPropsDefaults = {
  style: {
    display: [{ value: "flex" }],
    flexDirection: [{ value: "column" }],
    width: [{ value: { value: 100, unit: "%" } }],
    gap: [{ value: { value: 1, unit: "rem" } }],
  },
  props: {
    children: [],
    take: 10,
    sort: "newest" as const,
    mediaType: "both" as const,
    query: "",
    carousel: "slides" as const,
    videoDisplay: "video" as const,
    itemName: "media",
  },
} as const satisfies InstagramMediaContainerProps;
