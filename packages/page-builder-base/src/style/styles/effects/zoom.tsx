import { ZoomIn } from "lucide-react";
import { ZoomSchema, zoomStyleDefinition } from "./zoom.definition";

import { RawNumberInputWithUnit } from "../../../style-inputs/base/raw-number-input-with-units";
import { StyleDefinition } from "../../types";

export const zoomStyle = {
  ...zoomStyleDefinition,

  icon: ({ className }) => <ZoomIn className={className} />,
  defaultValue: 100,
  renderToCSS: (value) => {
    if (value === null || typeof value === "undefined" || value === 100) {
      return null;
    }

    return `zoom: ${(value / 100).toFixed(2)};`;
  },
  component: ({ value, onChange }) => (
    <RawNumberInputWithUnit
      icon={<ZoomIn className="size-4" />}
      defaultValue={{ value: value, unit: "%" }}
      onChange={(newValue) => onChange(newValue.value)}
      min={{ "%": 0 }}
      step={{ "%": 5 }}
      options={{ "%": [0, 50, 75, 100, 150, 200, 250, 300] }}
      forceUnit="%"
      noMax
    />
  ),
} as const satisfies StyleDefinition<typeof ZoomSchema>;
