import { BaseReaderBlockProps } from "@hacado/builder/reader";
import { ALL_STYLES_SCHEMA as zStyles } from "@hacado/page-builder-base/style/definitions";
import * as z from "zod";

export const AccordionItemPropsSchema = z.object({
  style: zStyles.describe(
    "Optional responsive styles. Keys must be from this block's supportedStyles; use getStyleSchema for value shapes.",
  ),
  props: z
    .object({
      title: z
        .object({
          children: z
            .array(z.any())
            .max(1)
            .describe("Single slot for the clickable header label."),
        })
        .describe(
          "Header region shown when the item is collapsed or expanded.",
        ),
      content: z
        .object({
          children: z
            .array(z.any())
            .describe("Blocks shown inside the panel when expanded."),
        })
        .describe("Expandable body region."),
      isOpen: z
        .boolean()
        .optional()
        .nullable()
        .describe("Whether this item's panel is expanded."),
    })
    .describe("Block configuration props"),
});

export type AccordionItemProps = z.infer<typeof AccordionItemPropsSchema>;
export type AccordionItemReaderProps = BaseReaderBlockProps<any> &
  AccordionItemProps;

export { AccordionItemPropsDefaults } from "./defaults";
