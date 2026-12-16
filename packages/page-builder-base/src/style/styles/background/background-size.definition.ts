import * as z from "zod";
export const options = [
  "auto",
  "cover",
  "contain",
  "initial",
  "inherit",
] as const;

export const BackgroundSizeSchema = z.enum(options);
export const backgroundSizeStyleDefinition = {
  name: "backgroundSize",
  label: "builder.pageBuilder.styles.properties.backgroundSize",
  description: "CSS background-size",
  category: "background",
  schema: BackgroundSizeSchema,
} as const;
