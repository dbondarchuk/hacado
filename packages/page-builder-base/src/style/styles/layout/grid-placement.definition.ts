import { GridLineSchema } from "./grid-line.definition";
export const gridColumnStartStyleDefinition = {
  name: "gridColumnStart",
  label: "builder.pageBuilder.styles.properties.gridColumnStart",
  description: "CSS grid-column-start",
  cssProperty: "grid-column-start",
  schema: GridLineSchema,
  category: "layout",
} as const;

export const gridColumnEndStyleDefinition = {
  name: "gridColumnEnd",
  label: "builder.pageBuilder.styles.properties.gridColumnEnd",
  description: "CSS grid-column-end",
  cssProperty: "grid-column-end",
  schema: GridLineSchema,
  category: "layout",
} as const;

export const gridRowStartStyleDefinition = {
  name: "gridRowStart",
  label: "builder.pageBuilder.styles.properties.gridRowStart",
  description: "CSS grid-row-start",
  cssProperty: "grid-row-start",
  schema: GridLineSchema,
  category: "layout",
} as const;

export const gridRowEndStyleDefinition = {
  name: "gridRowEnd",
  label: "builder.pageBuilder.styles.properties.gridRowEnd",
  description: "CSS grid-row-end",
  cssProperty: "grid-row-end",
  schema: GridLineSchema,
  category: "layout",
} as const;
