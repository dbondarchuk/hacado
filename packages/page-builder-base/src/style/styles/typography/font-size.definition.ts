import { zNumberValueWithUnit } from "../../zod";
export const FontSizeSchema = zNumberValueWithUnit;
export const fontSizeStyleDefinition = {
  name: "fontSize",
  label: "builder.pageBuilder.styles.properties.fontSize",
  description: "CSS font-size",
  category: "typography",
  schema: FontSizeSchema,
} as const;
