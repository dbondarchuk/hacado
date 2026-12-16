import * as z from "zod";
export const alignContentKeys = [
  "flex-start",
  "flex-end",
  "center",
  "space-between",
  "space-around",
  "space-evenly",
  "stretch",
] as const;

export const AlignContentSchema = z.enum(alignContentKeys);
export const alignContentStyleDefinition = {
  name: "alignContent",
  label: "builder.pageBuilder.styles.properties.alignContent",
  description: "CSS align-content for flex/grid",
  category: "layout",
  schema: AlignContentSchema,
} as const;
