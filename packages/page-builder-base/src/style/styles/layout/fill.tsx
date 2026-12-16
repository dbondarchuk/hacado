import { Paintbrush } from "lucide-react";
import { ColorExtendedInput } from "../../../style-inputs/base/color-exteneded-input";
import { getColorStyle } from "../../helpers/colors";
import { StyleDefinition } from "../../types";
import { FillSchema, fillStyleDefinition } from "./fill.definition";

export const fillStyle = {
  ...fillStyleDefinition,

  icon: ({ className }: { className?: string }) => (
    <Paintbrush className={className} />
  ),

  defaultValue: "currentColor",
  renderToCSS: (value: string | null | undefined) => {
    if (!value) return null;

    return `fill: ${getColorStyle(value)};`;
  },
  component: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) => (
    <ColorExtendedInput
      defaultValue={value || "currentColor"}
      onChange={onChange}
      nullable={false}
    />
  ),
} as const satisfies StyleDefinition<typeof FillSchema>;
