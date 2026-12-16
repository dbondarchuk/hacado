import { zColor } from "../../zod";
export const ColorSchema = zColor;
export const colorStyleDefinition = {
  name: "color",
  label: "builder.pageBuilder.styles.properties.color",
  description: "Text color; prefer brand/design tokens",
  category: "typography",
  schema: ColorSchema,
} as const;
