import * as z from "zod";
export const predefinedOptions = [
  "center",
  "top",
  "bottom",
  "left",
  "right",
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "initial",
  "inherit",
] as const;

export const CustomPositionSchema = z.object({
  x: z.number().min(0).max(100).optional().nullable(),
  y: z.number().min(0).max(100).optional().nullable(),
});

export const BackgroundPositionSchema = z.union([
  z.enum(predefinedOptions),
  CustomPositionSchema,
]);

export const backgroundPositionStyleDefinition = {
  name: "backgroundPosition",
  label: "builder.pageBuilder.styles.properties.backgroundPosition",
  description: "CSS background-position",
  category: "background",
  schema: BackgroundPositionSchema,
} as const;
