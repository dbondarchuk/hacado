import { TransformSchema } from "./schema";

export const transformStyleDefinition = {
  name: "transform",
  label: "builder.pageBuilder.styles.properties.transform",
  description: "CSS transform (translate/rotate/scale/skew)",
  category: "effects",
  schema: TransformSchema,
} as const;
