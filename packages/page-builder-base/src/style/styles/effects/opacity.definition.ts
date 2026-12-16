import * as z from "zod";
export const OpacitySchema = z.coerce.number<number>().min(0).max(100).int();
export const opacityStyleDefinition = {
  name: "opacity",
  label: "builder.pageBuilder.styles.properties.opacity",
  description: "CSS opacity 0-1",
  category: "effects",
  schema: OpacitySchema,
} as const;
