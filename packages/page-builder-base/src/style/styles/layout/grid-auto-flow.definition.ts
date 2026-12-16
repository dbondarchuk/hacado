import * as z from "zod";
export const gridAutoFlowKeys = [
  "row",
  "column",
  "dense",
  "row dense",
  "column dense",
] as const;

export const GridAutoFlowSchema = z.enum(gridAutoFlowKeys);
export const gridAutoFlowStyleDefinition = {
  name: "gridAutoFlow",
  label: "builder.pageBuilder.styles.properties.gridAutoFlow",
  description: "CSS grid-auto-flow",
  category: "layout",
  schema: GridAutoFlowSchema,
} as const;
