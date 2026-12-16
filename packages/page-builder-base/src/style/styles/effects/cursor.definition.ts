import * as z from "zod";
export const cursorKeys = [
  "auto",
  "default",
  "pointer",
  "text",
  "wait",
  "move",
  "not-allowed",
  "help",
  "crosshair",
  "grab",
  "grabbing",
] as const;

export const CursorSchema = z.enum(cursorKeys);
export const cursorStyleDefinition = {
  name: "cursor",
  label: "builder.pageBuilder.styles.properties.cursor",
  description: "CSS cursor",
  category: "effects",
  schema: CursorSchema,
} as const;
