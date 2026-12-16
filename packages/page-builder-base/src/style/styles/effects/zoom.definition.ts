import * as z from "zod";
export const ZoomSchema = z.coerce.number<number>().min(0);
export const zoomStyleDefinition = {
  name: "zoom",
  label: "builder.pageBuilder.styles.properties.zoom",
  description: "CSS zoom scale",
  category: "effects",
  schema: ZoomSchema,
} as const;
