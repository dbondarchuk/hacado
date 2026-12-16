import * as z from "zod";
export const options = [
  "border-box",
  "padding-box",
  "content-box",
  "text",
  "initial",
  "inherit",
] as const;

export const BackgroundClipSchema = z.enum(options);
export const backgroundClipStyleDefinition = {
  name: "backgroundClip",
  label: "builder.pageBuilder.styles.properties.backgroundClip",
  description: "CSS background-clip",
  category: "background",
  schema: BackgroundClipSchema,
} as const;
