import { Paintbrush } from "lucide-react";
import { ColorExtendedInput } from "../../../style-inputs/base/color-exteneded-input";
import { COLORS, getColorStyle } from "../../helpers/colors";
import { StyleDefinition } from "../../types";
import { ColorSchema, colorStyleDefinition } from "./color.definition";

export const colorStyle = {
  ...colorStyleDefinition,

  icon: ({ className }) => <Paintbrush className={className} />,

  defaultValue: COLORS.foreground.value,
  renderToCSS: (value) => {
    if (!value) return null;

    return `color: ${getColorStyle(value)};`;
  },
  component: ({ value, onChange }) => (
    <ColorExtendedInput
      defaultValue={value || COLORS.foreground.value}
      onChange={onChange}
      nullable={false}
    />
  ),
} as const satisfies StyleDefinition<typeof ColorSchema>;
