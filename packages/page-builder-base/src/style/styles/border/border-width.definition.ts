import { zAllOrPerSide, zNumberValueWithUnit } from "../../zod";
export const BorderWidthItemSchema = zNumberValueWithUnit;
export const BorderWidthSchema = zAllOrPerSide(BorderWidthItemSchema);
export const borderWidthStyleDefinition = {
  name: "borderWidth",
  label: "builder.pageBuilder.styles.properties.borderWidth",
  description: "CSS border-width",
  category: "border",
  schema: BorderWidthSchema,
} as const;
