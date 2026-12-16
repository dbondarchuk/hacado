import * as z from "zod";
export const ContentSchema = z.string();
export const contentStyleDefinition = {
  name: "content",
  label: "builder.pageBuilder.styles.properties.content",
  description: "CSS content for ::before/::after",
  category: "misc",
  schema: ContentSchema,
  allowExpression: false,
} as const;
