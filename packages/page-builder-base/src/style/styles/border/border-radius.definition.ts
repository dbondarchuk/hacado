import { zAllOrPerCorner, zNumberValueWithUnit } from "../../zod";
export const BorderRadiusItemSchema = zNumberValueWithUnit;
export const BorderRadiusSchema = zAllOrPerCorner(BorderRadiusItemSchema);
export const borderRadiusStyleDefinition = {
  name: "borderRadius",
  label: "builder.pageBuilder.styles.properties.borderRadius",
  description: "CSS border-radius",
  category: "border",
  schema: BorderRadiusSchema,
} as const;
