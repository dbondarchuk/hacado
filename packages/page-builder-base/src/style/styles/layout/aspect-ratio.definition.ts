import * as z from "zod";
export const predefinedOptions = ["initial", "inherit", "unset"] as const;
export const CustomAspectRatioSchema = z.object({
  x: z.number().min(1).max(100).optional().nullable(),
  y: z.number().min(1).max(100).optional().nullable(),
});

export const AspectRatioSchema = z.union([
  z.enum(predefinedOptions),
  CustomAspectRatioSchema,
]);

export const aspectRatioStyleDefinition = {
  name: "aspectRatio",
  label: "builder.pageBuilder.styles.properties.aspectRatio",
  description: "CSS aspect-ratio",
  category: "layout",
  schema: AspectRatioSchema,
} as const;
