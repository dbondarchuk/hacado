import { zFontFamilyValue } from "../../../style-inputs/helpers/font-family";

export const fontFamilyStyleDefinition = {
  name: "fontFamily",
  label: "builder.pageBuilder.styles.properties.fontFamily",
  description:
    "Font family: prefer PRIMARY/SECONDARY/TERTIARY brand tokens; catalog Google family names allowed as accents; system stacks as fallback",
  category: "typography",
  schema: zFontFamilyValue,
} as const;
