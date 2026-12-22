import { BaseReaderBlockProps } from "@hacado/builder/reader";
import { ALL_STYLES_SCHEMA as zStyles } from "@hacado/page-builder-base/style/definitions";
import { richTextValueSchema } from "@hacado/rte-inline/schema";
import { plateBodyValueSchema } from "@hacado/rte/plate-value";
import { Prettify } from "@hacado/types/utils";
import * as z from "zod";
import { aiLegacyOnly } from "../schema-compatibility";

export const TextPropsSchema = z.object({
  props: z
    .object({
      value: z
        .union([
          richTextValueSchema,
          aiLegacyOnly(plateBodyValueSchema),
          aiLegacyOnly(z.array(z.object({ type: z.string() }).passthrough())),
        ])
        .optional()
        .nullable()
        .describe(
          "Rich text body as body blocks. Preserve existing content, formatting and Mustache variables when editing; replacing value replaces the entire text. Prefer a separate Heading block for new page titles, but retain existing headings and use them when requested.",
        ),
    })
    .optional()
    .nullable()
    .describe("Block configuration props"),
  style: zStyles.describe(
    "Optional responsive styles. Keys must be from this block's supportedStyles; use getStyleSchema for value shapes.",
  ),
});

export type TextProps = Prettify<z.infer<typeof TextPropsSchema>>;
export type TextReaderProps = BaseReaderBlockProps<any> & TextProps;

export { TextPropsDefaults } from "./defaults";
