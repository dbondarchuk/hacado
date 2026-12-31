"use client";

import { countryOptions } from "@hacado/types/utils";
import countries from "countries-phone-masks";
import { Combobox } from "./combobox";
import "./css/flags.css";

type Country = (typeof countries)[number];

function toOption(country: Country, compact?: boolean) {
  return {
    value: country.iso,
    shortLabel: (
      <div title={country.name} className="flex min-w-0 items-center">
        {compact ? <span className="sr-only">{country.name}</span> : null}
        <div
          className={`self-center mr-2 flag ${country.iso.toLocaleLowerCase()}`}
        />
        <div className="truncate">{compact ? country.code : country.name}</div>
      </div>
    ),
    label: (
      <div title={country.name} className="flex justify-between w-full">
        <div className="flex">
          <div
            className={`self-center mr-2 flag ${country.iso.toLocaleLowerCase()}`}
          />
          <span>{country.name}</span>
        </div>
        <div>{country.code}</div>
      </div>
    ),
  };
}

const allowedCountries = countries.filter((country) =>
  countryOptions.some(
    (option) => option.toLowerCase() === country.iso.toLowerCase(),
  ),
);

export type CountrySelectProps = {
  value?: string;
  onValueChange: (iso: string) => void;
  disabled?: boolean;
  label: string;
  className?: string;
  listClassName?: string;
  /** When true, the closed trigger shows the dial code instead of the country name. */
  compact?: boolean;
};

export function CountrySelect({
  value,
  onValueChange,
  disabled,
  label,
  className,
  listClassName = "w-[400px]",
  compact,
}: CountrySelectProps) {
  const values = allowedCountries.map((country) => toOption(country, compact));

  return (
    <Combobox
      disabled={disabled}
      className={className}
      value={value}
      onItemSelect={onValueChange}
      values={values}
      listClassName={listClassName}
      searchLabel={label}
      customSearch={(search) => {
        const lowerSearch = search.toLocaleLowerCase();
        return allowedCountries
          .filter(
            (country) =>
              country.name.toLocaleLowerCase().includes(lowerSearch) ||
              country.iso.toLocaleLowerCase().includes(lowerSearch) ||
              country.code.toLocaleLowerCase().includes(lowerSearch),
          )
          .map((country) => toOption(country, compact));
      }}
    />
  );
}
