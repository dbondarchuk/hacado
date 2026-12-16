import * as z from "zod";
export const displayKeys = [
  "block",
  "inline",
  "inline-block",
  "flex",
  "inline-flex",
  "grid",
  "none",
] as const;

export const DisplaySchema = z.enum(displayKeys);
export const displayStyleDefinition = {
  name: "display",
  label: "builder.pageBuilder.styles.properties.display",
  description: "CSS display (block/flex/grid/none/…)",
  category: "layout",
  schema: DisplaySchema,
} as const;
