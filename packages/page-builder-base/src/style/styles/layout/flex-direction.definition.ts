import * as z from "zod";
export const flexDirectionKeys = [
  "row",
  "row-reverse",
  "column",
  "column-reverse",
] as const;

export const FlexDirectionSchema = z.enum(flexDirectionKeys);
export const flexDirectionStyleDefinition = {
  name: "flexDirection",
  label: "builder.pageBuilder.styles.properties.flexDirection",
  description: "CSS flex-direction",
  category: "layout",
  schema: FlexDirectionSchema,
} as const;
