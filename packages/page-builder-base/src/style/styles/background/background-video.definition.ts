import * as z from "zod";
export const BackgroundVideoSchema = z.object({
  src: z.string().optional(),
  poster: z.string().optional(),
});

export const backgroundVideoStyleDefinition = {
  name: "backgroundVideo",
  label: "builder.pageBuilder.styles.properties.backgroundVideo",
  description: "Background video asset",
  category: "background",
  schema: BackgroundVideoSchema,
} as const;
