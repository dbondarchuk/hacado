import { zFourSideValues } from "../../zod";
export const MarginSchema = zFourSideValues;
export const marginStyleDefinition = {
  name: "margin",
  label: "builder.pageBuilder.styles.properties.margin",
  description: "CSS margin (top/right/bottom/left)",
  category: "spacing",
  schema: MarginSchema,
} as const;
