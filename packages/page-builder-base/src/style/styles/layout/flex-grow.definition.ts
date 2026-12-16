import * as z from "zod";
export const FlexGrowSchema = z.coerce.number<number>().min(0).int();
export const flexGrowStyleDefinition = {
  name: "flexGrow",
  label: "builder.pageBuilder.styles.properties.flexGrow",
  description: "CSS flex-grow",
  category: "layout",
  schema: FlexGrowSchema,
} as const;
