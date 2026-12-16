import { zNumberValueWithUnitOrUnitless } from "../../zod";
export const LineHeightSchema = zNumberValueWithUnitOrUnitless;
export const lineHeightStyleDefinition = {
  name: "lineHeight",
  label: "builder.pageBuilder.styles.properties.lineHeight",
  description: "CSS line-height",
  category: "typography",
  schema: LineHeightSchema,
} as const;
