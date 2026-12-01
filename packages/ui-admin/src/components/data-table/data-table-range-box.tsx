"use client";

import { useI18n } from "@hacado/i18n/client";
import { DateRange } from "@hacado/types/general";
import { Button } from "@hacado/ui/button";
import { useTimeZone } from "@hacado/ui/context";
import { CalendarDatePicker } from "@hacado/ui/date-picker";
import { CalendarDateRangePicker } from "@hacado/ui/date-range-picker";
import { DateTime } from "luxon";
import { Options } from "nuqs";
import { useDataTableFilterPresentation } from "./data-table-filter-presentation";
import { DataTableInlineFilterSection } from "./data-table-inline-filter-section";

const dateRangeOptions = [
  "thisMonth",
  "lastMonth",
  "thisWeek",
  "lastWeek",
  "thisYear",
  "lastYear",
  "nextWeek",
  "nextMonth",
  "allTime",
] as const;

type DateRangeOption = (typeof dateRangeOptions)[number];

const getDateRange = (
  option: DateRangeOption,
  timeZone: string,
): DateRange | undefined => {
  const now = DateTime.now().setZone(timeZone);

  switch (option) {
    case "thisMonth":
      return {
        start: now.startOf("month").toJSDate(),
        end: now.endOf("month").toJSDate(),
      };
    case "lastMonth":
      return {
        start: now.minus({ months: 1 }).startOf("month").toJSDate(),
        end: now.minus({ months: 1 }).endOf("month").toJSDate(),
      };
    case "thisWeek":
      return {
        start: now.startOf("week").toJSDate(),
        end: now.endOf("week").toJSDate(),
      };
    case "lastWeek":
      return {
        start: now.minus({ weeks: 1 }).startOf("week").toJSDate(),
        end: now.minus({ weeks: 1 }).endOf("week").toJSDate(),
      };
    case "thisYear":
      return {
        start: now.startOf("year").toJSDate(),
        end: now.endOf("year").toJSDate(),
      };
    case "lastYear":
      return {
        start: now.minus({ years: 1 }).startOf("year").toJSDate(),
        end: now.minus({ years: 1 }).endOf("year").toJSDate(),
      };
    case "nextWeek":
      return {
        start: now.plus({ weeks: 1 }).startOf("week").toJSDate(),
        end: now.plus({ weeks: 1 }).endOf("week").toJSDate(),
      };
    case "nextMonth":
      return {
        start: now.plus({ months: 1 }).startOf("month").toJSDate(),
        end: now.plus({ months: 1 }).endOf("month").toJSDate(),
      };
    case "allTime":
    default:
      return {
        start: now.minus({ years: 10 }).toJSDate(),
        end: now.plus({ years: 10 }).toJSDate(),
      };
  }
};

const isSameDay = (left?: Date | null, right?: Date, timeZone?: string) => {
  if (!left || !right) return false;

  const leftDate = DateTime.fromJSDate(left).setZone(timeZone);
  const rightDate = DateTime.fromJSDate(right).setZone(timeZone);

  return leftDate.hasSame(rightDate, "day");
};

interface FilterBoxProps {
  title?: string;
  setStartValue: (
    value: Date | ((old: Date | null) => Date | null) | null,
    options?: Options | undefined,
  ) => Promise<URLSearchParams>;
  startValue: Date | null;
  setEndValue: (
    value: Date | ((old: Date | null) => Date | null) | null,
    options?: Options | undefined,
  ) => Promise<URLSearchParams>;
  endValue: Date | null;
  showRangeOptions?: boolean;
}

export function DataTableRangeBox({
  title,
  startValue,
  setStartValue,
  endValue,
  setEndValue,
  showRangeOptions = true,
}: FilterBoxProps) {
  const t = useI18n("ui");
  const presentation = useDataTableFilterPresentation();
  const timeZone = useTimeZone();
  const range: DateRange = {
    start: startValue || undefined,
    end: endValue || undefined,
  };

  const rangeOptionItems = showRangeOptions
    ? dateRangeOptions.map((option) => ({
        label: t(`dateRangePicker.rangeOptions.${option}`),
        name: option,
        value: getDateRange(option, timeZone),
      }))
    : [];

  const onRangeChange = (newRange?: DateRange) => {
    setStartValue(newRange?.start || null);
    setEndValue(newRange?.end || null);
  };

  if (presentation === "inline") {
    const activeCount = (startValue ? 1 : 0) + (endValue ? 1 : 0);

    return (
      <DataTableInlineFilterSection
        title={title ?? t("dateRangePicker.placeholder")}
        count={activeCount}
      >
        <div className="flex flex-col gap-3">
          {rangeOptionItems.length > 0 ? (
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:thin]">
              {rangeOptionItems.map((option) => {
                const active =
                  isSameDay(startValue, option.value?.start, timeZone) &&
                  isSameDay(endValue, option.value?.end, timeZone);

                return (
                  <Button
                    key={option.name}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    className="shrink-0"
                    onClick={() => onRangeChange(option.value)}
                  >
                    {option.label}
                  </Button>
                );
              })}
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-muted-foreground">
              {t("dateRangePicker.from")}
            </span>
            <CalendarDatePicker
              value={startValue}
              onChange={(date) => setStartValue(date ?? null)}
              clearable
              inline
              size="sm"
              dayBoundary="start"
              timeZone={timeZone}
              placeholder={t("dateRangePicker.from")}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-muted-foreground">
              {t("dateRangePicker.to")}
            </span>
            <CalendarDatePicker
              value={endValue}
              onChange={(date) => setEndValue(date ?? null)}
              clearable
              inline
              size="sm"
              dayBoundary="end"
              timeZone={timeZone}
              placeholder={t("dateRangePicker.to")}
            />
          </div>
        </div>
      </DataTableInlineFilterSection>
    );
  }

  return (
    <CalendarDateRangePicker
      range={range}
      onChange={onRangeChange}
      size="sm"
      className="w-full justify-center"
      rangeOptions={rangeOptionItems}
      timeZone={timeZone}
    />
  );
}
