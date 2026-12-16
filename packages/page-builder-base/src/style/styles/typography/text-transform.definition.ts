import * as z from "zod";
export const textTransformKeys = [
  "none",
  "capitalize",
  "uppercase",
  "lowercase",
  "full-width",
  "full-size-kana",
] as const;

export const TextTransformSchema = z.enum(textTransformKeys);
export const textTransformStyleDefinition = {
  name: "textTransform",
  label: "builder.pageBuilder.styles.properties.textTransform",
  description: "CSS text-transform (uppercase/lowercase/capitalize)",
  category: "typography",
  schema: TextTransformSchema,
} as const;
