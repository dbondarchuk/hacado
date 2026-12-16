import * as z from "zod";
export const objectFitKeys = [
  "fill",
  "contain",
  "cover",
  "none",
  "scale-down",
] as const;

export const ObjectFitSchema = z.enum(objectFitKeys);
export const objectFitStyleDefinition = {
  name: "objectFit",
  label: "builder.pageBuilder.styles.properties.objectFit",
  description: "CSS object-fit for replaced content",
  category: "layout" as const,
  schema: ObjectFitSchema,
} as const;
