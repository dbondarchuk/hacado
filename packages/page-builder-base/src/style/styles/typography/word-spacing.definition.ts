import { zNumberValueWithUnit } from "../../zod";
export const WordSpacingSchema = zNumberValueWithUnit;
export const wordSpacingStyleDefinition = {
  name: "wordSpacing",
  label: "builder.pageBuilder.styles.properties.wordSpacing",
  description: "CSS word-spacing",
  category: "typography",
  schema: WordSpacingSchema,
} as const;
