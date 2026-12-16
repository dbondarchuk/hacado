import { zFourSideValues } from "../../zod";
export const InsetSchema = zFourSideValues;
export const insetStyleDefinition = {
  name: "inset",
  label: "builder.pageBuilder.styles.properties.inset",
  description: "CSS inset (top/right/bottom/left shorthand)",
  category: "layout",
  schema: InsetSchema,
} as const;
