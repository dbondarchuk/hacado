import * as z from "zod";
export const justifySelfKeys = [
  "auto",
  "start",
  "end",
  "center",
  "stretch",
] as const;

export const JustifySelfSchema = z.enum(justifySelfKeys);
export const justifySelfStyleDefinition = {
  name: "justifySelf",
  label: "builder.pageBuilder.styles.properties.justifySelf",
  description: "CSS justify-self for grid item",
  category: "layout",
  schema: JustifySelfSchema,
} as const;
