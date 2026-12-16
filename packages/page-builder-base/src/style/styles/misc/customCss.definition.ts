import * as z from "zod";
export const CustomCSSSchema = z.string();
export const customCssStyleDefinition = {
  name: "customCss",
  label: "builder.pageBuilder.styles.properties.customCss",
  description: "Raw custom CSS declarations (use sparingly)",
  category: "misc",
  schema: CustomCSSSchema,
  allowExpression: false,
} as const;
