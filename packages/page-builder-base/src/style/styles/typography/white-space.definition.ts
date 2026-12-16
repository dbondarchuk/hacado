import * as z from "zod";
export const whiteSpaceKeys = [
  "normal",
  "nowrap",
  "pre",
  "pre-wrap",
  "pre-line",
  "break-spaces",
] as const;

export const WhiteSpaceSchema = z.enum(whiteSpaceKeys);
export const whiteSpaceStyleDefinition = {
  name: "whiteSpace",
  label: "builder.pageBuilder.styles.properties.whiteSpace",
  description: "CSS white-space (how whitespace collapses/wraps)",
  category: "typography",
  schema: WhiteSpaceSchema,
} as const;
