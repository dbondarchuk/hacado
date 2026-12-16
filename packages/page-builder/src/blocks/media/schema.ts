import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  getAllStylesWithAdditionalStyles,
  getStylesSchema,
  objectFitStyle,
  objectPositionStyle,
} from "@hacado/page-builder-base/style/definitions";
import { Prettify } from "@hacado/types/utils";
import * as z from "zod";

const styleDefinitions = getAllStylesWithAdditionalStyles({
  objectFit: objectFitStyle,
  objectPosition: objectPositionStyle,
});

const zStyles = getStylesSchema(styleDefinitions);

export const MediaPropsSchema = z.object({
  style: zStyles
    .optional()
    .nullable()
    .describe(
      "Optional responsive styles. Keys must be from this block's supportedStyles; use getStyleSchema for value shapes.",
    ),
  props: z
    .object({
      type: z
        .string()
        .optional()
        .nullable()
        .describe(
          'Media kind: "photo", "video", or a template expression such as {{ media.type }}.',
        ),
      src: z
        .string()
        .optional()
        .nullable()
        .describe("Media source URL for the photo or video."),
      alt: z
        .string()
        .optional()
        .nullable()
        .describe("Accessible alt text used when type resolves to photo."),
      linkHref: z
        .string()
        .optional()
        .nullable()
        .describe("Optional URL opened when the photo is clicked."),
      poster: z
        .string()
        .optional()
        .nullable()
        .describe("Thumbnail image URL shown before video playback."),
      controls: z
        .boolean()
        .optional()
        .nullable()
        .describe("Show native video controls."),
      autoplay: z
        .boolean()
        .optional()
        .nullable()
        .describe("Start video playback automatically when allowed."),
      loop: z
        .boolean()
        .optional()
        .nullable()
        .describe("Restart the video when it reaches the end."),
      muted: z
        .boolean()
        .optional()
        .nullable()
        .describe("Start video with audio muted."),
      preload: z
        .enum(["none", "metadata", "auto"])
        .optional()
        .nullable()
        .describe(
          "How much of the video file the browser may fetch before play.",
        ),
    })
    .optional()
    .nullable()
    .describe("Block configuration props"),
});

export type MediaProps = Prettify<z.infer<typeof MediaPropsSchema>>;
export type MediaReaderProps = BaseReaderBlockProps<any> & MediaProps;

export { MediaPropsDefaults } from "./defaults";

/** Resolve a configured/templated type string to photo or video. */
export function resolveMediaType(type?: string | null): "photo" | "video" {
  return (type ?? "").trim().toLowerCase() === "video" ? "video" : "photo";
}

export function mediaFileAccept(type?: string | null): string {
  const normalized = (type ?? "").trim().toLowerCase();
  if (normalized === "video") return "video/*";
  if (normalized === "photo") return "image/*";

  return "image/*,video/*";
}
