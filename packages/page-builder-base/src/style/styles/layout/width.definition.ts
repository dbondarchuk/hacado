import { widthOrHeightOptions } from "../../../style-inputs/base/types";
import { getZNumberValueWithUnitOrKeyword } from "../../zod";
export const WidthSchema = getZNumberValueWithUnitOrKeyword(
  widthOrHeightOptions.map((option) => option.value),
);

export const widthStyleDefinition = {
  name: "width",
  label: "builder.pageBuilder.styles.properties.width",
  description: "CSS width",
  category: "layout",
  schema: WidthSchema,
} as const;
