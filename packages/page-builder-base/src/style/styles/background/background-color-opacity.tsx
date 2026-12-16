import { Blend } from "lucide-react";
import {
  BackgroundColorOpacitySchema,
  backgroundColorOpacityStyleDefinition,
} from "./background-color-opacity.definition";

import { RawNumberInputWithUnit } from "../../../style-inputs/base/raw-number-input-with-units";
import { StyleDefinition } from "../../types";

export const BackgroundColorOpacityVar = "background-color-opacity";

export const backgroundColorOpacityStyle = {
  ...backgroundColorOpacityStyleDefinition,

  icon: ({ className }) => <Blend className={className} />,
  defaultValue: 100,
  renderToCSS: (value) => {
    if (value === null || typeof value === "undefined") return null;

    return `--${BackgroundColorOpacityVar}: ${(value / 100).toFixed(2)};`;
  },
  component: ({ value, onChange }) => (
    <RawNumberInputWithUnit
      icon={<Blend className="size-4" />}
      defaultValue={{ value: value, unit: "%" }}
      onChange={(newValue) => onChange(newValue.value)}
      min={{ "%": 0 }}
      max={{ "%": 100 }}
      step={{ "%": 1 }}
      options={{ "%": [0, 25, 50, 75, 100] }}
      forceUnit="%"
    />
  ),
} as const satisfies StyleDefinition<typeof BackgroundColorOpacitySchema>;
