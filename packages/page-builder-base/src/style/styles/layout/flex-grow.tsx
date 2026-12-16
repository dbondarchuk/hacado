import { ArrowLeftRight } from "lucide-react";
import {
  FlexGrowSchema,
  flexGrowStyleDefinition,
} from "./flex-grow.definition";

import { RawNumberInput } from "../../../style-inputs/base/raw-number-input";
import { StyleDefinition } from "../../types";

export const flexGrowStyle = {
  ...flexGrowStyleDefinition,

  icon: ({ className }) => <ArrowLeftRight className={className} />,
  defaultValue: 0,
  renderToCSS: (value) => {
    if (value === null || typeof value === "undefined") return null;

    return `flex-grow: ${value};`;
  },
  component: ({ value, onChange }) => (
    <RawNumberInput
      iconLabel={<ArrowLeftRight className="size-4" />}
      value={value}
      setValue={onChange}
      options={[0, 1, 2, 3, 4, 5]}
      nullable={false}
      min={0}
      max={99}
      step={1}
    />
  ),
} as const satisfies StyleDefinition<typeof FlexGrowSchema>;
