import * as z from "zod";
export const BackgroundColorOpacitySchema = z.coerce
  .number<number>()
  .min(0)
  .max(100)
  .int();

export const backgroundColorOpacityStyleDefinition = {
  name: "backgroundColorOpacity",
  label: "builder.pageBuilder.styles.properties.backgroundColorOpacity",
  description: "Background color opacity overlay",
  category: "background",
  schema: BackgroundColorOpacitySchema,
} as const;
