import * as z from "zod";
export const GridTemplateColumnsSchema = z.string();
export const gridTemplateColumnsStyleDefinition = {
  name: "gridTemplateColumns",
  label: "builder.pageBuilder.styles.properties.gridTemplateColumns",
  description: "CSS grid-template-columns",
  category: "layout",
  schema: GridTemplateColumnsSchema,
} as const;
