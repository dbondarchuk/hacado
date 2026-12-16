import * as z from "zod";
export const userSelectKeys = ["auto", "none", "text", "all"] as const;
export const UserSelectSchema = z.enum(userSelectKeys);
export const userSelectStyleDefinition = {
  name: "userSelect",
  label: "builder.pageBuilder.styles.properties.userSelect",
  description: "CSS user-select",
  category: "effects",
  schema: UserSelectSchema,
} as const;
