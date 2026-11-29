import { Type } from "lucide-react";
import * as z from "zod";
import {
  resolveFontFamilyCss,
  zFontFamilyValue,
} from "../../../style-inputs/helpers/font-family";
import { StyleDefinition } from "../../types";
import { FontFamilyPicker } from "./font-family-picker";

export const fontFamilyStyle = {
  name: "fontFamily",
  label: "builder.pageBuilder.styles.properties.fontFamily",
  description:
    "Font family: prefer PRIMARY/SECONDARY/TERTIARY brand tokens; catalog Google family names allowed as accents; system stacks as fallback",
  category: "typography",
  icon: ({ className }) => <Type className={className} />,
  schema: zFontFamilyValue,
  defaultValue: "INHERIT",
  renderToCSS: (value) => {
    if (!value) return null;

    return `font-family: ${resolveFontFamilyCss(value)};`;
  },
  component: ({ value, onChange }) => (
    <FontFamilyPicker
      value={value}
      onChange={(next) => onChange(next as z.infer<typeof zFontFamilyValue>)}
    />
  ),
} as const satisfies StyleDefinition<typeof zFontFamilyValue>;
