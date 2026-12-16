import { FilterSchema } from "./schema";

export const filterStyleDefinition = {
  name: "filter",
  label: "builder.pageBuilder.styles.properties.filter",
  description: "CSS filter effects (blur, brightness, etc.)",
  category: "effects",
  schema: FilterSchema,
} as const;
