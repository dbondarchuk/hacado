import * as z from "zod";
export const options = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
  "initial",
  "inherit",
] as const;

export const BackgroundBlendModeSchema = z.enum(options);
export const backgroundBlendModeStyleDefinition = {
  name: "backgroundBlendMode",
  label: "builder.pageBuilder.styles.properties.backgroundBlendMode",
  description: "CSS background-blend-mode",
  category: "background",
  schema: BackgroundBlendModeSchema,
} as const;
