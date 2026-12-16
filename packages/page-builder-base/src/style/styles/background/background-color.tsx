import { PaintBucket } from "lucide-react";
import { ColorExtendedInput } from "../../../style-inputs/base/color-exteneded-input";
import { COLORS, getColorStyle } from "../../helpers/colors";
import { StyleDefinition } from "../../types";
import {
  BackgroundColorSchema,
  backgroundColorStyleDefinition,
} from "./background-color.definition";

import { BackgroundColorOpacityVar } from "./background-color-opacity";

export const backgroundColorStyle = {
  ...backgroundColorStyleDefinition,

  icon: ({ className }) => <PaintBucket className={className} />,

  defaultValue: COLORS.primary.value,
  renderToCSS: (value) => {
    if (!value) return "";

    return `background-color: ${getColorStyle(value, `--${BackgroundColorOpacityVar}`)};`;
  },
  component: ({ value, onChange }) => (
    <ColorExtendedInput
      defaultValue={value || COLORS.primary.value}
      onChange={(newValue) => onChange(newValue)}
      nullable={false}
    />
  ),
} as const satisfies StyleDefinition<typeof BackgroundColorSchema>;
