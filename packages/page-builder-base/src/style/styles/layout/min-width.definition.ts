import { widthOrHeightOptions } from "../../../style-inputs/base/types";
import { getZNumberValueWithUnitOrKeyword } from "../../zod";
export const MinWidthSchema = getZNumberValueWithUnitOrKeyword(
  widthOrHeightOptions.map((option) => option.value),
);

export const minWidthStyleDefinition = {
  name: "minWidth",
  label: "builder.pageBuilder.styles.properties.minWidth",
  description: "CSS min-width",
  category: "layout",
  schema: MinWidthSchema,
} as const;
