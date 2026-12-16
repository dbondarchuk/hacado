import * as z from "zod";
export const alignItemsKeys = [
  "flex-start",
  "flex-end",
  "center",
  "baseline",
  "stretch",
] as const;

export const AlignItemsSchema = z.enum(alignItemsKeys);
export const alignItemsStyleDefinition = {
  name: "alignItems",
  label: "builder.pageBuilder.styles.properties.alignItems",
  description: "CSS align-items for flex/grid",
  category: "layout",
  schema: AlignItemsSchema,
} as const;
