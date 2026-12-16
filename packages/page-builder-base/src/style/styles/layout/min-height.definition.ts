import { widthOrHeightOptions } from "../../../style-inputs/base/types";
import { getZNumberValueWithUnitOrKeyword } from "../../zod";
export const MinHeightSchema = getZNumberValueWithUnitOrKeyword(
  widthOrHeightOptions.map((option) => option.value),
);

export const minHeightStyleDefinition = {
  name: "minHeight",
  label: "builder.pageBuilder.styles.properties.minHeight",
  description: "CSS min-height",
  category: "layout",
  schema: MinHeightSchema,
} as const;
