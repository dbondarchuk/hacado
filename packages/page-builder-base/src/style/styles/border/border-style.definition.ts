import * as z from "zod";
import { zAllOrPerSide } from "../../zod";
export const borderStyleKeys = [
  "solid",
  "dashed",
  "dotted",
  "double",
  "groove",
  "ridge",
  "inset",
  "outset",
  "none",
  "hidden",
] as const;

export const BorderStyleItemSchema = z.enum(borderStyleKeys);
export const BorderStyleSchema = zAllOrPerSide(BorderStyleItemSchema);
export const borderStyleStyleDefinition = {
  name: "borderStyle",
  label: "builder.pageBuilder.styles.properties.borderStyle",
  description: "CSS border-style",
  category: "border",
  schema: BorderStyleSchema,
} as const;
