import * as z from "zod";
export const verticalAlignKeys = [
  "baseline",
  "sub",
  "super",
  "text-top",
  "text-bottom",
  "middle",
  "top",
  "bottom",
] as const;

export const VerticalAlignSchema = z.enum(verticalAlignKeys);
export const verticalAlignStyleDefinition = {
  name: "verticalAlign",
  label: "builder.pageBuilder.styles.properties.verticalAlign",
  description: "CSS vertical-align",
  category: "layout" as const,
  schema: VerticalAlignSchema,
} as const;
