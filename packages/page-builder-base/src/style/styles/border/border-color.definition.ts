import { zAllOrPerSide, zColor } from "../../zod";
export const BorderColorItemSchema = zColor;
export const BorderColorSchema = zAllOrPerSide(BorderColorItemSchema);
export const borderColorStyleDefinition = {
  name: "borderColor",
  label: "builder.pageBuilder.styles.properties.borderColor",
  description: "CSS border-color; prefer brand/design tokens",
  category: "border",
  schema: BorderColorSchema,
} as const;
