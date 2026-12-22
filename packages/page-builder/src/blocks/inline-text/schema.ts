import { BaseReaderBlockProps } from "@hacado/builder/reader";
import { ALL_STYLES_SCHEMA as zStyles } from "@hacado/page-builder-base/style/definitions";
import { inlineTextValueSchema } from "@hacado/rte-inline/schema";
import { Prettify } from "@hacado/types/utils";
import * as z from "zod";
import { aiLegacyOnly } from "../schema-compatibility";

export const InlineTextPropsSchema = z.object({
  props: z
    .object({
      text: z
        .union([inlineTextValueSchema, aiLegacyOnly(z.any())])
        .optional()
        .nullable()
        .describe(
          "One inline paragraph, as a plain string or an array with exactly one paragraph of formatted text runs. Inline text does not support links, images, or multiple paragraphs. Preserve existing run marks when editing.",
        ),
      // url: z.string().optional().nullable(),
    })
    .optional()
    .nullable()
    .describe("Block configuration props"),
  style: zStyles.describe(
    "Optional responsive styles. Keys must be from this block's supportedStyles; use getStyleSchema for value shapes.",
  ),
});

export type InlineTextProps = Prettify<z.infer<typeof InlineTextPropsSchema>>;
export type InlineTextReaderProps = BaseReaderBlockProps<any> & InlineTextProps;

export { InlineTextPropsDefaults } from "./defaults";
