import * as z from "zod";
export const alignSelfKeys = [
  "auto",
  "flex-start",
  "flex-end",
  "center",
  "baseline",
  "stretch",
] as const;

export const AlignSelfSchema = z.enum(alignSelfKeys);
export const alignSelfStyleDefinition = {
  name: "alignSelf",
  label: "builder.pageBuilder.styles.properties.alignSelf",
  description: "CSS align-self for flex/grid item",
  category: "layout",
  schema: AlignSelfSchema,
} as const;
