import * as z from "zod";
import { zColor } from "../../zod";
export const gradientDirectionOptions = [
  "to-right",
  "to-left",
  "to-top",
  "to-bottom",
  "to-top-right",
  "to-top-left",
  "to-bottom-right",
  "to-bottom-left",
  "custom",
] as const;

export const BackgroundImageSchema = z.object({
  type: z.enum(["url", "gradient", "none"]),
  value: z.string().optional(),
  gradientType: z.enum(["linear", "radial"]).optional(),
  gradientDirection: z.enum(gradientDirectionOptions).optional(),
  gradientAngle: z.coerce.number<number>().min(0).max(360).optional(),
  gradientColors: z.array(zColor).optional(),
});

export const backgroundImageStyleDefinition = {
  name: "backgroundImage",
  label: "builder.pageBuilder.styles.properties.backgroundImage",
  description: "Background image, gradient, or asset URL",
  category: "background",
  schema: BackgroundImageSchema,
} as const;
