import * as z from "zod";
export const GridTemplateRowsSchema = z.string();
export const gridTemplateRowsStyleDefinition = {
  name: "gridTemplateRows",
  label: "builder.pageBuilder.styles.properties.gridTemplateRows",
  description: "CSS grid-template-rows",
  category: "layout",
  schema: GridTemplateRowsSchema,
} as const;
