import { zNumberValueWithUnit } from "../../zod";
export const GapSchema = zNumberValueWithUnit;
export const gapStyleDefinition = {
  name: "gap",
  label: "builder.pageBuilder.styles.properties.gap",
  description: "CSS gap for flex/grid",
  category: "spacing",
  schema: GapSchema,
} as const;
