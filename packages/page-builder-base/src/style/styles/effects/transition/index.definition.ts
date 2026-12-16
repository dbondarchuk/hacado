import { TransitionSchema } from "./schema";

export const transitionStyleDefinition = {
  name: "transition",
  label: "builder.pageBuilder.styles.properties.transition",
  description: "CSS transition shorthand",
  category: "effects",
  schema: TransitionSchema,
} as const;
