import type {
  FinancialOverviewPeriod,
  TimeGrouping,
} from "@hacado/types/financials";
import type { DateRange } from "@hacado/types/general";
import { DateTime } from "luxon";

/** Resolve a named financials period (and prior comparable range) in the org timezone. */
export function resolveFinancialOverviewPeriodRanges(
  period: FinancialOverviewPeriod,
  timeZone: string,
): { range?: DateRange; compareRange?: DateRange } {
  const now = DateTime.now().setZone(timeZone);

  switch (period) {
    case "thisWeek": {
      const start = now.startOf("week");
      const end = now.endOf("week");
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: start.minus({ weeks: 1 }).toJSDate(),
          end: end.minus({ weeks: 1 }).toJSDate(),
        },
      };
    }
    case "lastWeek": {
      const start = now.minus({ weeks: 1 }).startOf("week");
      const end = now.minus({ weeks: 1 }).endOf("week");
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: start.minus({ weeks: 1 }).toJSDate(),
          end: end.minus({ weeks: 1 }).toJSDate(),
        },
      };
    }
    case "thisMonth": {
      const start = now.startOf("month");
      const end = now.endOf("month");
      const prior = now.minus({ months: 1 });
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: prior.startOf("month").toJSDate(),
          end: prior.endOf("month").toJSDate(),
        },
      };
    }
    case "lastMonth": {
      const prior = now.minus({ months: 1 });
      const start = prior.startOf("month");
      const end = prior.endOf("month");
      const before = now.minus({ months: 2 });
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: before.startOf("month").toJSDate(),
          end: before.endOf("month").toJSDate(),
        },
      };
    }
    case "thisYear": {
      const start = now.startOf("year");
      const end = now.endOf("year");
      const prior = now.minus({ years: 1 });
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: prior.startOf("year").toJSDate(),
          end: prior.endOf("year").toJSDate(),
        },
      };
    }
    case "lastYear": {
      const prior = now.minus({ years: 1 });
      const start = prior.startOf("year");
      const end = prior.endOf("year");
      const before = now.minus({ years: 2 });
      return {
        range: { start: start.toJSDate(), end: end.toJSDate() },
        compareRange: {
          start: before.startOf("year").toJSDate(),
          end: before.endOf("year").toJSDate(),
        },
      };
    }
    case "allTime":
    default:
      return { range: undefined, compareRange: undefined };
  }
}

export function defaultTimeGroupingForPeriod(
  period: FinancialOverviewPeriod | "custom",
): TimeGrouping {
  switch (period) {
    case "thisWeek":
    case "lastWeek":
      return "day";
    case "thisYear":
    case "lastYear":
    case "allTime":
      return "month";
    case "thisMonth":
    case "lastMonth":
    case "custom":
    default:
      return "day";
  }
}
