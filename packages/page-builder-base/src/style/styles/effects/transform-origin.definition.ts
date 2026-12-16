import * as z from "zod";
export const transformOriginKeys = [
  "center",
  "top",
  "top left",
  "top right",
  "left",
  "right",
  "bottom",
  "bottom left",
  "bottom right",
] as const;

export const TransformOriginSchema = z.enum(transformOriginKeys);
export const transformOriginStyleDefinition = {
  name: "transformOrigin",
  label: "builder.pageBuilder.styles.properties.transformOrigin",
  description: "CSS transform-origin",
  category: "effects",
  schema: TransformOriginSchema,
} as const;
