import * as z from "zod";
export const FlexShrinkSchema = z.coerce.number<number>().min(0).int();
export const flexShrinkStyleDefinition = {
  name: "flexShrink",
  label: "builder.pageBuilder.styles.properties.flexShrink",
  description: "CSS flex-shrink",
  category: "layout",
  schema: FlexShrinkSchema,
} as const;
