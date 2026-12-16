import { zNumberValueWithUnit } from "../../zod";
export const LetterSpacingSchema = zNumberValueWithUnit;
export const letterSpacingStyleDefinition = {
  name: "letterSpacing",
  label: "builder.pageBuilder.styles.properties.letterSpacing",
  description: "CSS letter-spacing",
  category: "typography",
  schema: LetterSpacingSchema,
} as const;
