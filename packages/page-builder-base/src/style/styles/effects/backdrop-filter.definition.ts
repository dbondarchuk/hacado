import { FilterSchema } from "./filter/schema";

export const backdropFilterStyleDefinition = {
  name: "backdropFilter",
  label: "builder.pageBuilder.styles.properties.backdropFilter",
  description: "CSS backdrop-filter",
  category: "effects",
  schema: FilterSchema,
} as const;
