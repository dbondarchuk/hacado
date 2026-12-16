import { RulerDimensionLine } from "lucide-react";
import { RawNumberInputWithUnit } from "../../../style-inputs/base/raw-number-input-with-units";
import { StyleDefinition } from "../../types";
import { renderRawNumberWithUnitCss } from "../../utils";
import { GapSchema, gapStyleDefinition } from "./gap.definition";

export const gapStyle = {
  ...gapStyleDefinition,

  icon: ({ className }) => <RulerDimensionLine className={className} />,
  defaultValue: { value: 0.5, unit: "rem" },
  renderToCSS: (value) => {
    if (!value) return null;

    return `gap: ${renderRawNumberWithUnitCss(value)};`;
  },
  component: ({ value, onChange }) => (
    <RawNumberInputWithUnit
      icon={<RulerDimensionLine className="size-4" />}
      defaultValue={value}
      onChange={onChange}
    />
  ),
} as const satisfies StyleDefinition<typeof GapSchema>;
