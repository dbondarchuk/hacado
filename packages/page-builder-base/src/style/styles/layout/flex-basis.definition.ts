import * as z from "zod";
export const FlexBasisSchema = z.coerce.number<number>().min(0).max(100).int();
export const flexBasisStyleDefinition = {
  name: "flexBasis",
  label: "builder.pageBuilder.styles.properties.flexBasis",
  description: "CSS flex-basis",
  category: "effects",
  schema: FlexBasisSchema,
} as const;
