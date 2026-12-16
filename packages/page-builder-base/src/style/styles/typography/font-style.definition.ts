import * as z from "zod";
export const FontStyleSchema = z.enum(["normal", "italic", "oblique"]);
export const fontStyleStyleDefinition = {
  name: "fontStyle",
  label: "builder.pageBuilder.styles.properties.fontStyle",
  description: "CSS font-style (normal/italic)",
  category: "typography",
  schema: FontStyleSchema,
} as const;
