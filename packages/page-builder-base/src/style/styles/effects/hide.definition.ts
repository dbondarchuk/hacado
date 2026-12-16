import * as z from "zod";
export const HideSchema = z.coerce.boolean<boolean>();
export const hideStyleDefinition = {
  name: "hide",
  label: "builder.pageBuilder.styles.properties.hide",
  description: "Hide the element (display none / visibility helper)",
  category: "layout",
  schema: HideSchema,
} as const;
