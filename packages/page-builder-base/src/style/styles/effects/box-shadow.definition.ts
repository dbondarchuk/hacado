import * as z from "zod";
import { zColor } from "../../zod";
export const BoxShadowSchema = z.object({
  x: z.number().default(0),
  y: z.number().default(0),
  blur: z.number().default(0),
  spread: z.number().default(0),
  color: zColor,
  inset: z.boolean().default(false),
});

export const boxShadowStyleDefinition = {
  name: "boxShadow",
  label: "builder.pageBuilder.styles.properties.boxShadow",
  description: "CSS box-shadow",
  category: "effects",
  schema: BoxShadowSchema,
} as const;
