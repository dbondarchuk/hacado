import * as z from "zod";
export const FontWeightSchema = z.enum([
  "normal",
  "bold",
  "100",
  "200",
  "300",
  "400",
  "500",
  "600",
  "700",
  "800",
  "900",
]);

export const fontWeightStyleDefinition = {
  name: "fontWeight",
  label: "builder.pageBuilder.styles.properties.fontWeight",
  description: "CSS font-weight",
  category: "typography",
  schema: FontWeightSchema,
} as const;
