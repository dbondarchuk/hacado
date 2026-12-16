import * as z from "zod";
export const overflowWrapKeys = ["normal", "break-word", "anywhere"] as const;
export const OverflowWrapSchema = z.enum(overflowWrapKeys);
export const overflowWrapStyleDefinition = {
  name: "overflowWrap",
  label: "builder.pageBuilder.styles.properties.overflowWrap",
  description: "CSS overflow-wrap / word-wrap",
  category: "typography",
  schema: OverflowWrapSchema,
} as const;
