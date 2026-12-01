"use client";

import { useI18n } from "@hacado/i18n/client";
import { WeekIdentifier } from "@hacado/types/general";
import { Button } from "@hacado/ui/button";
import { Card, CardContent } from "@hacado/ui/card";
import { cn } from "@hacado/ui/cn";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import { useOptionalResponsiveDialog } from "@hacado/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import {
  eachOfInterval,
  getDateFromWeekIdentifier,
  getWeekIdentifier,
  hasSame,
} from "@hacado/utils/time";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import { FC, useCallback, useEffect, useMemo, useState } from "react";

export type WeekSelectorProps = {
  onWeekChange?: (week: WeekIdentifier) => void;
  initialWeek?: WeekIdentifier;
  minWeek?: WeekIdentifier;
  maxWeek?: WeekIdentifier;
  className?: string;
  disabled?: boolean;
  /**
   * Expand the calendar below the trigger instead of using a popover.
   * Defaults to true inside mobile ResponsiveDialog drawers (Vaul blocks nested popovers).
   */
  inline?: boolean;
};

export const WeekSelector: FC<WeekSelectorProps> = ({
  onWeekChange,
  initialWeek,
  minWeek,
  maxWeek,
  className,
  disabled,
  inline,
}) => {
  const t = useI18n("ui");
  const responsiveDialog = useOptionalResponsiveDialog();
  const useInline =
    inline ?? (!!responsiveDialog?.isReady && responsiveDialog.isMobile);

  const [week, setWeek] = useState(
    initialWeek ?? getWeekIdentifier(new Date()),
  );

  const viewDate = useMemo(
    () => DateTime.fromJSDate(getDateFromWeekIdentifier(week)),
    [week],
  );

  const [isOpen, setIsOpen] = useState(false);

  const minDate = useMemo(
    () =>
      minWeek
        ? DateTime.fromJSDate(getDateFromWeekIdentifier(minWeek)).startOf("day")
        : DateTime.now().startOf("day").minus({ years: 10 }),
    [minWeek],
  );

  const maxDate = useMemo(
    () =>
      maxWeek
        ? DateTime.fromJSDate(getDateFromWeekIdentifier(maxWeek)).endOf("day")
        : DateTime.now().endOf("day").plus({ years: 10 }),
    [maxWeek],
  );

  const updateWeek = useCallback(
    (newWeek: WeekIdentifier) => {
      if (week === newWeek) return;

      setWeek(newWeek);

      if (onWeekChange) {
        onWeekChange(newWeek);
      }
    },
    [onWeekChange, week],
  );

  const weekStart = useMemo(() => viewDate.startOf("week"), [viewDate]);
  const weekEnd = useMemo(() => viewDate.endOf("week"), [viewDate]);
  const dateRangeText = `${weekStart.toFormat("MMM d")} - ${weekEnd.toFormat("MMM d, yyyy")}`;

  useEffect(() => {
    let week = initialWeek || getWeekIdentifier(new Date());
    const date = (w: WeekIdentifier) =>
      DateTime.fromJSDate(getDateFromWeekIdentifier(w));

    if (minDate && date(week) < minDate) {
      week = getWeekIdentifier(minDate);
    }

    if (maxDate && date(week) > maxDate) {
      week = getWeekIdentifier(maxDate);
    }

    setWeek(week);
  }, [initialWeek, minDate, maxDate]);

  const years = useMemo(() => {
    return eachOfInterval(minDate, maxDate, "year").map((date) => date.year);
  }, [minDate, maxDate]);

  const currentYear = useMemo(() => viewDate.year, [viewDate]);

  const months = useMemo(
    () =>
      eachOfInterval(
        viewDate.startOf("year"),
        viewDate.endOf("year"),
        "month",
      ).map((date) => ({
        value: date.month.toString(),
        label: date.toFormat("MMMM"),
      })),
    [currentYear],
  );

  const weeks = useMemo(() => {
    const monthStart = viewDate.startOf("month");
    const monthEnd = viewDate.endOf("month");
    const calendarStart = monthStart.startOf("week");
    const calendarEnd = monthEnd.endOf("week");

    const days = eachOfInterval(calendarStart, calendarEnd, "day");
    const result: DateTime[][] = [];
    let currentWeek: DateTime[] = [];

    days.forEach((day, index) => {
      currentWeek.push(day);
      if (index % 7 === 6) {
        result.push(currentWeek);
        currentWeek = [];
      }
    });

    return result;
  }, [viewDate]);

  const isWeekSelectable = useCallback(
    (week: WeekIdentifier) => {
      if (!minDate && !maxDate) return true;

      const start = DateTime.fromJSDate(
        getDateFromWeekIdentifier(week),
      ).startOf("week");

      const end = start.endOf("week");
      const days = eachOfInterval(start, end, "day");

      for (const day of days) {
        if (minDate && day < minDate) return false;
        if (maxDate && day > maxDate) return false;
      }

      return true;
    },
    [minDate, maxDate],
  );

  const canGoToPreviousMonth = useMemo(() => {
    if (!minDate) return true;

    const previousMonth = viewDate.minus({ months: 1 });
    return previousMonth.startOf("month") >= minDate.startOf("month");
  }, [viewDate, minDate]);

  const canGoToNextMonth = useMemo(() => {
    if (!maxDate) return true;

    const nextMonth = viewDate.plus({ months: 1 });
    return nextMonth.endOf("month") <= maxDate.endOf("month");
  }, [viewDate, maxDate]);

  const goToPreviousMonth = useCallback(() => {
    if (!canGoToPreviousMonth) return;

    updateWeek(getWeekIdentifier(viewDate.minus({ months: 1 })));
  }, [canGoToPreviousMonth, updateWeek, viewDate]);

  const goToNextMonth = useCallback(() => {
    if (!canGoToNextMonth) return;

    updateWeek(getWeekIdentifier(viewDate.plus({ months: 1 })));
  }, [canGoToNextMonth, updateWeek, viewDate]);

  const goToCurrentWeek = useCallback(() => {
    const today: DateTime = DateTime.now();
    let dateToUse = today;

    if (minDate && today < minDate) {
      dateToUse = minDate;
    }

    if (maxDate && today > maxDate) {
      dateToUse = maxDate;
    }

    updateWeek(getWeekIdentifier(dateToUse));
  }, [minDate, maxDate, updateWeek]);

  const handleYearChange = useCallback(
    (yearStr: string) => {
      const year = Number.parseInt(yearStr, 10);
      const newDate = viewDate.set({ year });

      if (minDate && newDate < minDate) {
        return minDate.set({ year });
      }

      if (maxDate && newDate > maxDate) {
        return maxDate.set({ year });
      }

      updateWeek(getWeekIdentifier(newDate));
    },
    [minDate, maxDate, updateWeek, viewDate],
  );

  const handleMonthChange = useCallback(
    (monthStr: string) => {
      const month = Number.parseInt(monthStr, 10);
      const newDate = viewDate.set({ month });

      if (minDate && newDate < minDate && newDate.year === minDate.year) {
        return newDate.set({ month: minDate.month });
      }

      if (maxDate && newDate > maxDate && newDate.year === maxDate.year) {
        return newDate.set({ month: maxDate.month });
      }

      updateWeek(getWeekIdentifier(newDate));
    },
    [minDate, maxDate, updateWeek, viewDate],
  );

  const selectWeek = useCallback(
    (week: WeekIdentifier) => {
      if (!isWeekSelectable(week)) return;

      updateWeek(week);
      setIsOpen(false);
    },
    [isWeekSelectable, updateWeek],
  );

  const dayNames = [
    t("calendar.mon"),
    t("calendar.tue"),
    t("calendar.wed"),
    t("calendar.thu"),
    t("calendar.fri"),
    t("calendar.sat"),
    t("calendar.sun"),
  ];

  const trigger = (
    <Button
      type="button"
      variant="outline"
      disabled={disabled}
      className={cn(
        "w-full max-w-full justify-center text-left font-normal py-2",
        !useInline && className,
      )}
      onClick={useInline ? () => setIsOpen((current) => !current) : undefined}
      aria-expanded={useInline ? isOpen : undefined}
    >
      <Calendar />
      <span>{dateRangeText}</span>
    </Button>
  );

  const panel = (
    <Card className="border-0 shadow-none">
      <CardContent className="p-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={goToPreviousMonth}
              disabled={!canGoToPreviousMonth}
              aria-label={t("calendar.previousMonth")}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <div className="flex gap-2">
              <Select
                value={viewDate.month.toString()}
                onValueChange={handleMonthChange}
              >
                <SelectTrigger className="h-8 max-w-[160px] w-fit">
                  <SelectValue placeholder={t("calendar.month")} />
                </SelectTrigger>
                <SelectContent>
                  {months.map((month) => {
                    const isDisabled =
                      (minDate &&
                        minDate.year === currentYear &&
                        Number.parseInt(month.value) < minDate.month) ||
                      (maxDate &&
                        maxDate.year === currentYear &&
                        Number.parseInt(month.value) > maxDate.month);

                    return (
                      <SelectItem
                        key={month.value}
                        value={month.value}
                        disabled={isDisabled}
                      >
                        {month.label}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>

              <Select
                value={viewDate.year.toString()}
                onValueChange={handleYearChange}
              >
                <SelectTrigger className="h-8 max-w-[120px] w-fit">
                  <SelectValue placeholder={t("calendar.year")} />
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={goToNextMonth}
              disabled={!canGoToNextMonth}
              aria-label={t("calendar.nextMonth")}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="calendar">
            <div className="mb-1 grid grid-cols-7 gap-1">
              {dayNames.map((day) => (
                <div
                  key={day}
                  className="py-1 text-center text-xs font-medium text-muted-foreground"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="space-y-1">
              {weeks.map((weekDays, weekIndex) => {
                const isSelectedWeek = weekDays.some(
                  (day) => day >= weekStart && day <= weekEnd,
                );

                const weekIdentifier = getWeekIdentifier(weekDays[1]);
                const weekSelectable = isWeekSelectable(weekIdentifier);

                return (
                  <div
                    key={weekIndex}
                    className={cn(
                      "relative grid grid-cols-7 gap-1",
                      isSelectedWeek && "rounded-md bg-primary/10",
                      !weekSelectable && "opacity-50",
                    )}
                  >
                    {weekSelectable ? (
                      <button
                        type="button"
                        className="absolute inset-0 z-10 cursor-pointer"
                        onClick={() => selectWeek(weekIdentifier)}
                        aria-label={`Select week of ${weekDays[0].toFormat("MMM d")}`}
                      />
                    ) : null}

                    {weekDays.map((day, dayIndex) => {
                      const isDisabled =
                        (minDate && day < minDate) ||
                        (maxDate && day > maxDate);

                      return (
                        <div
                          key={dayIndex}
                          className={cn(
                            "relative z-0 py-2 text-center",
                            !hasSame(day, viewDate, "month") &&
                              "text-muted-foreground opacity-50",
                            hasSame(day, DateTime.now(), "day") &&
                              "rounded-md bg-primary text-primary-foreground",
                            isDisabled && "text-muted-foreground opacity-30",
                          )}
                        >
                          <span className="text-sm">{day.toFormat("d")}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={goToCurrentWeek}
            className="self-center"
          >
            {t("calendar.today")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  if (useInline) {
    return (
      <div className={cn("flex w-full flex-col gap-2", className)}>
        {trigger}
        {isOpen ? (
          <div className="overflow-hidden rounded-md border bg-popover">
            {panel}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen} modal>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        className="w-auto min-w-[var(--radix-popover-trigger-width,400px)] max-w-[calc(100vw-2rem)] p-0"
        align="start"
      >
        {panel}
      </PopoverContent>
    </Popover>
  );
};
