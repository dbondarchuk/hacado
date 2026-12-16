import { widthOrHeightOptions } from "../../../style-inputs/base/types";
import { getZNumberValueWithUnitOrKeyword } from "../../zod";
export const MaxWidthSchema = getZNumberValueWithUnitOrKeyword(
  widthOrHeightOptions.map((option) => option.value),
);

export const maxWidthStyleDefinition = {
  name: "maxWidth",
  label: "builder.pageBuilder.styles.properties.maxWidth",
  description: "CSS max-width",
  category: "layout",
  schema: MaxWidthSchema,
} as const;
