"use client";

import React from "react";

import {
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
} from "lucide-react";
import { FieldExpressionsControl } from "../style/types";
import {
  FourSideValues,
  NumberValueWithUnitOrGlobalKeyword,
} from "../style/zod";
import { RawNumberInputWithUnitsAndKeywords } from "./base/raw-number-input-with-units-and-keywords";
import { FieldExpressionSlot } from "./field-expression-slot";

type Props = {
  defaultValue: FourSideValues;
  onChange: (value: FourSideValues) => void;
  notAllowedGlobalKeywords?: React.ComponentProps<
    typeof RawNumberInputWithUnitsAndKeywords
  >["notAllowedGlobalKeywords"];
  allowNegative?: boolean;
  noMin?: boolean;
  noMax?: boolean;
  expressions?: FieldExpressionsControl;
};

const sides = [
  { name: "top", Icon: AlignStartHorizontal },
  { name: "bottom", Icon: AlignEndHorizontal },
  { name: "left", Icon: AlignStartVertical },
  { name: "right", Icon: AlignEndVertical },
] as const;

const step = {
  px: 1,
  rem: 0.2,
  base: 1,
};

const min = {
  px: 0,
  rem: 0,
  base: 0,
};

const max = {
  px: 100,
  rem: 80,
  base: 80,
};

const options = {
  px: [1, 2, 4, 8, 10, 12, 16, 24, 36, 48, 64],
  rem: [0.5, 1, 1.2, 1.3, 1.5, 2, 3, 4, 5, 6],
  base: [1, 5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100],
};

export const FourSideValuesInput: React.FC<Props> = ({
  defaultValue,
  onChange,
  notAllowedGlobalKeywords,
  allowNegative,
  noMin,
  noMax,
  expressions,
}) => {
  const [value, setValue] = React.useState<FourSideValues>(
    defaultValue ?? {
      top: null,
      bottom: null,
      left: null,
      right: null,
    },
  );

  React.useEffect(() => {
    setValue(defaultValue);
  }, [defaultValue]);

  const handleChange = (
    internalName: keyof FourSideValues,
    nValue?: NumberValueWithUnitOrGlobalKeyword | null,
  ) => {
    const v = {
      ...value,
      [internalName]: nValue,
    };

    setValue(v);
    onChange(v);
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      {sides.map(({ name, Icon }) => (
        <div key={name} className="w-full flex flex-row gap-1">
          <FieldExpressionSlot path={name} control={expressions}>
            <RawNumberInputWithUnitsAndKeywords
              icon={<Icon size={16} />}
              value={value[name]}
              onChange={(val) => handleChange(name, val)}
              step={step}
              min={min}
              max={max}
              options={options}
              nullable
              notAllowedGlobalKeywords={notAllowedGlobalKeywords}
              allowNegative={allowNegative}
              noMin={noMin}
              noMax={noMax}
            />
          </FieldExpressionSlot>
        </div>
      ))}
    </div>
  );
};
