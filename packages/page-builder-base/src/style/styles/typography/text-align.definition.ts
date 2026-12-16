import * as z from "zod";
export const textAlignKeys = ["left", "center", "right", "justify"] as const;
export const TextAlignSchema = z.enum(textAlignKeys);
export const textAlignStyleDefinition = {
  name: "textAlign",
  label: "builder.pageBuilder.styles.properties.textAlign",
  description: "CSS text-align",
  category: "typography",
  schema: TextAlignSchema,
} as const;
