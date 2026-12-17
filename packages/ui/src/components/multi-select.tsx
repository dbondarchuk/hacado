"use client";

import { useI18n } from "@hacado/i18n/client";
import React from "react";
import { cn } from "../utils";

import { Check, ChevronsUpDown, X } from "lucide-react";
import { Badge } from "./badge";
import { Button, ButtonProps } from "./button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "./command";
import { invalidControlClass, isInvalidProp } from "./invalid-field";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

export type OptionType = {
  label: string;
  value: string;
};

interface MultiSelectProps {
  options: OptionType[];
  selected: string[];
  onChange?: (value: string[]) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  size?: ButtonProps["size"];
}

const minimumHeights: Record<NonNullable<ButtonProps["size"]>, string> = {
  none: "min-h-0",
  default: "min-h-9",
  xs: "min-h-7",
  sm: "min-h-8",
  md: "min-h-9",
  lg: "min-h-10",
  xl: "min-h-11",
  "2xl": "min-h-12",
  icon: "min-h-8",
};

const MultiSelect = React.forwardRef<HTMLButtonElement, MultiSelectProps>(
  (
    {
      options,
      selected,
      onChange,
      className,
      placeholder,
      disabled,
      size,
      ...props
    },
    ref,
  ) => {
    const t = useI18n("ui");
    const [open, setOpen] = React.useState(false);
    const invalid = isInvalidProp(props);

    const handleUnselect = (item: string) => {
      if (disabled) return;

      onChange?.(selected.filter((i) => i !== item));
    };

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            {...props}
            ref={ref}
            variant="outline"
            role="combobox"
            aria-expanded={open}
            size={size}
            className={cn(
              "h-auto w-full min-w-0 justify-between gap-2 py-1 ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
              minimumHeights[size ?? "default"],
              invalidControlClass,
              open && "ring-2 ring-offset-2",
              open && (invalid ? "ring-destructive" : "ring-ring"),
              className,
            )}
            onClick={() => setOpen(!open)}
            disabled={disabled}
          >
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5 whitespace-normal text-left">
              {selected.map((item) => (
                <Badge
                  variant="secondary"
                  key={item}
                  className="max-w-full min-w-0"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleUnselect(item);
                  }}
                >
                  <span className="min-w-0 break-words">
                    {options.find((opt) => opt.value === item)?.label || item}
                  </span>
                  <span
                    role="button"
                    aria-label={`${t("actions.delete")}: ${options.find((opt) => opt.value === item)?.label || item}`}
                    aria-disabled={disabled || undefined}
                    tabIndex={disabled ? -1 : 0}
                    className="ml-1 shrink-0 cursor-pointer rounded-full ring-offset-background outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        handleUnselect(item);
                      }
                    }}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleUnselect(item);
                    }}
                  >
                    <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
                  </span>
                </Badge>
              ))}
              {(!selected || !selected.length) && (
                <div className="text-sm text-muted-foreground font-normal">
                  {placeholder || t("multiSelect.placeholder")}
                </div>
              )}
            </div>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className={"min-w-max p-0 w-[var(--radix-popper-anchor-width)]"}
        >
          <Command className={className}>
            <CommandInput placeholder={t("common.search")} />
            <CommandEmpty>{t("common.noResults")}</CommandEmpty>
            <CommandGroup className="max-h-64 overflow-auto">
              <CommandList>
                {options.map((option) => (
                  <CommandItem
                    key={option.value}
                    onSelect={() => {
                      onChange?.(
                        selected.includes(option.value)
                          ? selected.filter((item) => item !== option.value)
                          : [...selected, option.value],
                      );

                      setOpen(true);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        selected.includes(option.value)
                          ? "opacity-100"
                          : "opacity-0",
                      )}
                    />
                    {option.label}
                  </CommandItem>
                ))}
              </CommandList>
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>
    );
  },
);

MultiSelect.displayName = "MultiSelect";

export { MultiSelect };
