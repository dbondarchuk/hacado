import * as z from "zod";
export const ObjectPositionSchema = z.object({
  x: z.number().min(0).max(100).optional().nullable(),
  y: z.number().min(0).max(100).optional().nullable(),
});

export const objectPositionStyleDefinition = {
  name: "objectPosition",
  label: "builder.pageBuilder.styles.properties.objectPosition",
  description: "CSS object-position",
  category: "layout" as const,
  schema: ObjectPositionSchema,
} as const;
