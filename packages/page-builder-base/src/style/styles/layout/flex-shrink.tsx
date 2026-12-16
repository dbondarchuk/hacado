import { Minimize2 } from "lucide-react";
import {
  FlexShrinkSchema,
  flexShrinkStyleDefinition,
} from "./flex-shrink.definition";

import { RawNumberInput } from "../../../style-inputs/base/raw-number-input";
import { StyleDefinition } from "../../types";

export const flexShrinkStyle = {
  ...flexShrinkStyleDefinition,

  icon: ({ className }) => <Minimize2 className={className} />,
  defaultValue: 1,
  renderToCSS: (value) => {
    if (value === null || typeof value === "undefined") return null;

    return `flex-shrink: ${value};`;
  },
  component: ({ value, onChange }) => (
    <RawNumberInput
      iconLabel={<Minimize2 className="size-4" />}
      value={value}
      setValue={onChange}
      options={[0, 1, 2, 3]}
      nullable={false}
      min={0}
      max={99}
      step={1}
    />
  ),
} as const satisfies StyleDefinition<typeof FlexShrinkSchema>;
