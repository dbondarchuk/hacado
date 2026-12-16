import { zColor } from "../../zod";
export const FillSchema = zColor;
export const fillStyleDefinition = {
  name: "fill",
  label: "builder.pageBuilder.styles.properties.fill",
  description: "SVG/CSS fill color",
  category: "layout" as const,
  schema: FillSchema,
} as const;
