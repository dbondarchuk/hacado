import * as z from "zod";
import { zColor } from "../../zod";
export const TextShadowSchema = z.object({
  x: z.number().default(0),
  y: z.number().default(0),
  blur: z.number().default(0),
  color: zColor,
});

export const textShadowStyleDefinition = {
  name: "textShadow",
  label: "builder.pageBuilder.styles.properties.textShadow",
  description: "CSS text-shadow",
  category: "typography",
  schema: TextShadowSchema,
} as const;
