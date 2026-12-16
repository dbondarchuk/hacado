import { zFourSideValues } from "../../zod";
export const PaddingSchema = zFourSideValues;
export const paddingStyleDefinition = {
  name: "padding",
  label: "builder.pageBuilder.styles.properties.padding",
  description: "CSS padding (top/right/bottom/left)",
  category: "spacing",
  schema: PaddingSchema,
} as const;
