import * as z from "zod";
export const ZIndexSchema = z.coerce.number<number>().int();
export const zIndexStyleDefinition = {
  name: "zIndex",
  label: "builder.pageBuilder.styles.properties.zIndex",
  description: "CSS z-index stacking order",
  category: "layout",
  schema: ZIndexSchema,
} as const;
