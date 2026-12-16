import * as z from "zod";
export const textDecorationKeys = [
  "none",
  "underline",
  "overline",
  "line-through",
] as const;

export const TextDecorationSchema = z.enum(textDecorationKeys);
export const textDecorationStyleDefinition = {
  name: "textDecoration",
  label: "builder.pageBuilder.styles.properties.textDecoration",
  description: "CSS text-decoration (underline, etc.)",
  category: "typography",
  schema: TextDecorationSchema,
} as const;
