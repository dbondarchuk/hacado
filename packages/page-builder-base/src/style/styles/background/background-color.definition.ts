import { zColor } from "../../zod";
export const BackgroundColorSchema = zColor;
export const backgroundColorStyleDefinition = {
  name: "backgroundColor",
  label: "builder.pageBuilder.styles.properties.backgroundColor",
  description: "Background color; prefer brand/design tokens",
  category: "background",
  schema: BackgroundColorSchema,
} as const;
