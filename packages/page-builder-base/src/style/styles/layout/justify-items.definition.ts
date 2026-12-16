import * as z from "zod";
export const justifyItemsKeys = ["start", "end", "center", "stretch"] as const;
export const JustifyItemsSchema = z.enum(justifyItemsKeys);
export const justifyItemsStyleDefinition = {
  name: "justifyItems",
  label: "builder.pageBuilder.styles.properties.justifyItems",
  description: "CSS justify-items for grid",
  category: "layout",
  schema: JustifyItemsSchema,
} as const;
