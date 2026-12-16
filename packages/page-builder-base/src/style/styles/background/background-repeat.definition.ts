import * as z from "zod";
export const options = [
  "repeat",
  "no-repeat",
  "repeat-x",
  "repeat-y",
  "space",
  "round",
  "initial",
  "inherit",
] as const;

export const BackgroundRepeatSchema = z.enum(options);
export const backgroundRepeatStyleDefinition = {
  name: "backgroundRepeat",
  label: "builder.pageBuilder.styles.properties.backgroundRepeat",
  description: "CSS background-repeat",
  category: "background",
  schema: BackgroundRepeatSchema,
} as const;
