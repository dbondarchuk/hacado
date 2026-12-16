import * as z from "zod";
export const flexWrapKeys = ["nowrap", "wrap", "wrap-reverse"] as const;
export const FlexWrapSchema = z.enum(flexWrapKeys);
export const flexWrapStyleDefinition = {
  name: "flexWrap",
  label: "builder.pageBuilder.styles.properties.flexWrap",
  description: "CSS flex-wrap",
  category: "layout",
  schema: FlexWrapSchema,
} as const;
