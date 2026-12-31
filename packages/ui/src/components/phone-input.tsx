import countries from "countries-phone-masks";
import React from "react";
import { cn } from "../utils";
import { CountrySelect } from "./country-select";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupInputClasses,
} from "./input-group";
import { Mask, MaskedInput } from "./masked-input";

export type PhoneInputProps = {
  label: string;
  defaultCountry?: string;
  value?: string;
  onChange?: (value: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: () => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
};

export const PhoneInput: React.FC<PhoneInputProps> = ({
  disabled,
  label,
  className,
  defaultCountry = "US",
  inputClassName,
  ...props
}) => {
  const [mask, setMask] = React.useState<Mask | undefined>(undefined);
  const [maskPlaceholder, setMaskPlaceholder] = React.useState<
    string | undefined
  >(undefined);

  const onCountryChange = (iso: string) => {
    const country = countries.find((c) => c.iso === iso);
    const countryMask =
      country?.mask && Array.isArray(country?.mask)
        ? country?.mask[0]
        : (country?.mask as string);

    const maskPlaceholder = countryMask
      ? `${country?.code} ${countryMask?.replaceAll("#", "_")}`
      : "";

    const mask = countryMask
      ? `${country?.code} ${countryMask}`
          .split("")
          .map((c) => (c === "#" ? /[0-9]/ : c))
      : undefined;

    setMask(mask);
    setMaskPlaceholder(maskPlaceholder);
  };

  React.useEffect(() => onCountryChange(defaultCountry), [defaultCountry]);

  return (
    <InputGroup className={className}>
      <InputGroupAddon className="border-r-0 rounded-r-none">
        <label htmlFor="countryCode" className="sr-only">
          {label}
        </label>
        <CountrySelect
          compact
          disabled={disabled}
          className="min-w-fit *:border-r-0 *:rounded-r-none ring-0 ring-offset-0 focus-within:ring-0"
          value={defaultCountry}
          onValueChange={onCountryChange}
          label={label}
        />
      </InputGroupAddon>
      <InputGroupInput>
        <MaskedInput
          {...props}
          disabled={disabled}
          mask={mask}
          className={cn(
            InputGroupInputClasses({ variant: "prefix" }),
            inputClassName,
          )}
          placeholder={maskPlaceholder}
        />
      </InputGroupInput>
    </InputGroup>
  );
};
