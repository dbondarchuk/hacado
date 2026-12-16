import { Type } from "lucide-react";
import * as z from "zod";
import {
  resolveFontFamilyCss,
  zFontFamilyValue,
} from "../../../style-inputs/helpers/font-family";
import { StyleDefinition } from "../../types";
import { FontFamilyPicker } from "./font-family-picker";
import { fontFamilyStyleDefinition } from "./font-family.definition";

export const fontFamilyStyle = {
  ...fontFamilyStyleDefinition,

  icon: ({ className }) => <Type className={className} />,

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
