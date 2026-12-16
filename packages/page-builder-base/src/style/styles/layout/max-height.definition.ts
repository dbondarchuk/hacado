import { widthOrHeightOptions } from "../../../style-inputs/base/types";
import { getZNumberValueWithUnitOrKeyword } from "../../zod";
export const MaxHeightSchema = getZNumberValueWithUnitOrKeyword(
  widthOrHeightOptions.map((option) => option.value),
);

export const maxHeightStyleDefinition = {
  name: "maxHeight",
  label: "builder.pageBuilder.styles.properties.maxHeight",
  description: "CSS max-height",
  category: "layout",
  schema: MaxHeightSchema,
} as const;
