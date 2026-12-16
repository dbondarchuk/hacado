import type { BaseAllKeys } from "@hacado/i18n/keys";
import { widthOrHeightOptions } from "../../../style-inputs/base/types";
import { getZNumberValueWithUnitOrKeyword } from "../../zod";
export const HeightSchema = getZNumberValueWithUnitOrKeyword(
  widthOrHeightOptions.map((option) => option.value),
);

export const heightStyleDefinition = {
  name: "height",
  label: "builder.pageBuilder.styles.properties.height" satisfies BaseAllKeys,
  description: "CSS height",
  category: "layout",
  schema: HeightSchema,
} as const;
