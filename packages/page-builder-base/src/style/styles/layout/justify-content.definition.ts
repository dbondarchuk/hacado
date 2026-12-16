import * as z from "zod";
export const justifyContentKeys = [
  "flex-start",
  "flex-end",
  "center",
  "space-between",
  "space-around",
  "space-evenly",
] as const;

export const JustifyContentSchema = z.enum(justifyContentKeys);
export const justifyContentStyleDefinition = {
  name: "justifyContent",
  label: "builder.pageBuilder.styles.properties.justifyContent",
  description: "CSS justify-content for flex/grid",
  category: "layout",
  schema: JustifyContentSchema,
} as const;
