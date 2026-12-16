import * as z from "zod";
export const textOverflowKeys = ["clip", "ellipsis"] as const;
export const TextOverflowSchema = z.enum(textOverflowKeys);
export const textOverflowStyleDefinition = {
  name: "textOverflow",
  label: "builder.pageBuilder.styles.properties.textOverflow",
  description: "CSS text-overflow (ellipsis clipping)",
  category: "typography",
  schema: TextOverflowSchema,
} as const;
