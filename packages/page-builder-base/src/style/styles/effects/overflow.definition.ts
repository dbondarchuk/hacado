import * as z from "zod";
export const overflowKeys = [
  "visible",
  "hidden",
  "scroll",
  "auto",
  "clip",
] as const;

export const OverflowSchema = z.enum(overflowKeys);
export const overflowStyleDefinition = {
  name: "overflow",
  label: "builder.pageBuilder.styles.properties.overflow",
  description: "CSS overflow clipping/scroll",
  category: "layout",
  schema: OverflowSchema,
} as const;
