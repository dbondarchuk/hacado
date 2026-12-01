"use client";

import { useI18n } from "@hacado/i18n/client";
import { CalendarIcon } from "@radix-ui/react-icons";
import { X } from "lucide-react";
import { DateTime } from "luxon";
import React from "react";
import { cn } from "../utils";
import { Button, type ButtonSize } from "./button";
import { Calendar, type CalendarProps } from "./calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

export type CalendarDatePickerProps = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "onChange"
> &
  Omit<
    Extract<CalendarProps, { mode: "single" }>,
    "mode" | "defaultMonth" | "selected" | "onSelect"
  > & {
    value?: Date | null;
    onChange?: (date?: Date) => void;
    placeholder?: string;
    clearable?: boolean;
    size?: ButtonSize;
    /** Normalize selected calendar day to start or end of day. */
    dayBoundary?: "start" | "end";
    /**
     * Render the calendar in-place instead of a portaled popover.
     * Required inside drawers (vaul blocks pointer events outside drawer content).
     */
    inline?: boolean;
  };

export function CalendarDatePicker({
  className,
  value,
  onChange,
  placeholder,
  clearable = false,
  size = "default",
  dayBoundary = "start",
  timeZone,
  inline = false,
  ...rest
}: CalendarDatePickerProps) {
  const t = useI18n("ui");
  const [open, setOpen] = React.useState(false);

  const getDateTime = (date: Date) => {
    const d = DateTime.fromJSDate(date);
    if (timeZone) {
      return d.setZone(timeZone, { keepLocalTime: true });
    }

    return d;
  };

  const onSelect = (date?: Date) => {
    if (!date) {
      onChange?.(undefined);
      return;
    }

    const boundary =
      dayBoundary === "end"
        ? getDateTime(date).endOf("day")
        : getDateTime(date).startOf("day");

    onChange?.(boundary.toJSDate());
    setOpen(false);
  };

  const trigger = (
    <Button
      type="button"
      variant="outline"
      size={size}
      className={cn(
        "w-full justify-start text-left font-normal",
        !value && "text-muted-foreground",
        clearable && value && "pe-9",
      )}
      onClick={inline ? () => setOpen((current) => !current) : undefined}
      aria-expanded={inline ? open : undefined}
    >
      <CalendarIcon className="mr-2 size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        {value
          ? getDateTime(value).toFormat("LLL dd, y")
          : (placeholder ?? t("dateRangePicker.datePlaceholder"))}
      </span>
    </Button>
  );

  const clearButton =
    clearable && value ? (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("common.clear")}
        className="absolute end-1 top-1/2 size-6 -translate-y-1/2"
        onClick={() => {
          onChange?.(undefined);
          setOpen(false);
        }}
      >
        <X className="size-3.5 text-muted-foreground" />
      </Button>
    ) : null;

  const calendar = (
    <Calendar
      autoFocus
      {...rest}
      timeZone={timeZone}
      mode="single"
      defaultMonth={value ?? undefined}
      selected={value ?? undefined}
      onSelect={onSelect}
    />
  );

  if (inline) {
    return (
      <div className={cn("flex w-full flex-col gap-2", className)}>
        <div className="relative w-full">
          {trigger}
          {clearButton}
        </div>
        {open ? (
          <div className="overflow-hidden rounded-md border bg-popover">
            {calendar}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn("relative w-full", className)}>
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          {calendar}
        </PopoverContent>
      </Popover>
      {clearButton}
    </div>
  );
}
