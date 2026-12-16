import { AnimationSchema } from "./schema";

export const animationStyleDefinition = {
  name: "animation",
  label: "builder.pageBuilder.styles.properties.animation",
  description: "CSS animation settings (name, duration, easing, etc.)",
  category: "effects",
  schema: AnimationSchema,
} as const;
