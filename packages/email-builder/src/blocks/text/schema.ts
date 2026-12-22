import { richTextValueSchema } from "@hacado/rte-inline/schema";
import { plateBodyValueSchema } from "@hacado/rte/plate-value";
import * as z from "zod";
import { zStyles } from "../../style-inputs/helpers/zod";

export const TextPropsSchema = z.object({
  style: zStyles.describe(
    "Typography, colors, spacing, and alignment for the text block.",
  ),
  props: z
    .object({
      value: z
        .union([
          richTextValueSchema,
          plateBodyValueSchema.meta({ aiLegacyOnly: true }),
          z
            .array(z.object({ type: z.string() }).passthrough())
            .meta({ aiLegacyOnly: true }),
        ])
        .optional()
        .nullable()
        .describe(
          'Email body copy, greetings, details and footers as rich text blocks with formatted text runs, links, lists, quotes, images and tables. An ordinary paragraph is [{"type":"paragraph","content":[{"text":"Hello {{fields.name}}"}]}]. Preserve existing content and Mustache variables when editing; replacing value replaces the entire text. Use absolute URLs in emails.',
        ),
    })
    .optional()
    .nullable()
    .describe("Text block content settings."),
});

export type TextProps = z.infer<typeof TextPropsSchema>;

export { TextPropsDefaults } from "./defaults";
