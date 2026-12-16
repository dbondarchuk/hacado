import * as z from "zod";
export const positionKeys = [
  "static",
  "relative",
  "absolute",
  "fixed",
  "sticky",
] as const;

export const PositionSchema = z.enum(positionKeys);
export const positionStyleDefinition = {
  name: "position",
  label: "builder.pageBuilder.styles.properties.position",
  description: "CSS position (static/relative/absolute/fixed/sticky)",
  category: "layout",
  schema: PositionSchema,
} as const;
