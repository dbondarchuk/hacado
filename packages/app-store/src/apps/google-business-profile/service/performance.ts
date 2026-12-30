import { DateTime } from "luxon";
import {
  GBP_PERFORMANCE_KEYWORD_MONTHS,
  GBP_PERFORMANCE_LOOKBACK_DAYS,
} from "../const";
import type {
  GbpPerformanceDay,
  GbpPerformanceReport,
  GbpPerformanceSnapshot,
  GbpPerformanceTotals,
  GbpSearchKeyword,
} from "../models";

export const GBP_DAILY_METRICS = [
  "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
  "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
  "BUSINESS_IMPRESSIONS_MOBILE_MAPS",
  "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
  "BUSINESS_DIRECTION_REQUESTS",
  "CALL_CLICKS",
  "WEBSITE_CLICKS",
  "MESSAGING_CLICKS",
  "BUSINESS_BOOKINGS",
  "BUSINESS_FOOD_MENU_CLICKS",
] as const;

export type GbpDailyMetric = (typeof GBP_DAILY_METRICS)[number];

export type GoogleDate = {
  year?: number;
  month?: number;
  day?: number;
};

export type GoogleDatedValue = {
  date?: GoogleDate;
  value?: string;
};

export type GoogleDailyMetricSeries = {
  dailyMetric?: string;
  timeSeries?: {
    datedValues?: GoogleDatedValue[];
  };
};

export const EMPTY_PERFORMANCE_TOTALS: GbpPerformanceTotals = {
  impressions: 0,
  impressionsSearch: 0,
  impressionsMaps: 0,
  websiteClicks: 0,
  callClicks: 0,
  directionRequests: 0,
  messagingClicks: 0,
  bookings: 0,
  foodMenuClicks: 0,
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatGoogleDate(date?: GoogleDate): string | undefined {
  if (!date?.year || !date.month || !date.day) return undefined;

  return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

export function formatGoogleMonth(date?: GoogleDate): string | undefined {
  if (!date?.year || !date.month) return undefined;

  return `${date.year}-${pad(date.month)}`;
}

export function parseCount(value?: string): number {
  if (!value) return 0;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function performanceDateRange(
  lookbackDays = GBP_PERFORMANCE_LOOKBACK_DAYS,
  now: DateTime = DateTime.utc(),
): { start: DateTime; end: DateTime; startDate: string; endDate: string } {
  const end = now.startOf("day").minus({ days: 1 });
  const start = end.minus({ days: lookbackDays - 1 });

  return {
    start,
    end,
    startDate: start.toISODate()!,
    endDate: end.toISODate()!,
  };
}

export function performanceKeywordRange(
  months = GBP_PERFORMANCE_KEYWORD_MONTHS,
  now: DateTime = DateTime.utc(),
): {
  start: DateTime;
  end: DateTime;
  startMonth: string;
  endMonth: string;
} {
  const end = now.startOf("month");
  const start = end.minus({ months: months - 1 });

  return {
    start,
    end,
    startMonth: start.toFormat("yyyy-MM"),
    endMonth: end.toFormat("yyyy-MM"),
  };
}

function emptyDay(date: string): GbpPerformanceDay {
  return { date, ...EMPTY_PERFORMANCE_TOTALS };
}

function addMetric(
  day: GbpPerformanceDay,
  metric: string | undefined,
  value: number,
) {
  if (metric === "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH") {
    day.impressionsSearch += value;
    day.impressions += value;
    return;
  }

  if (metric === "BUSINESS_IMPRESSIONS_MOBILE_SEARCH") {
    day.impressionsSearch += value;
    day.impressions += value;
    return;
  }

  if (metric === "BUSINESS_IMPRESSIONS_DESKTOP_MAPS") {
    day.impressionsMaps += value;
    day.impressions += value;
    return;
  }

  if (metric === "BUSINESS_IMPRESSIONS_MOBILE_MAPS") {
    day.impressionsMaps += value;
    day.impressions += value;
    return;
  }

  if (metric === "WEBSITE_CLICKS") day.websiteClicks += value;
  else if (metric === "CALL_CLICKS") day.callClicks += value;
  else if (metric === "BUSINESS_DIRECTION_REQUESTS") {
    day.directionRequests += value;
  } else if (metric === "MESSAGING_CLICKS") day.messagingClicks += value;
  else if (metric === "BUSINESS_BOOKINGS") day.bookings += value;
  else if (metric === "BUSINESS_FOOD_MENU_CLICKS") day.foodMenuClicks += value;
}

export function sumPerformanceDays(
  days: GbpPerformanceDay[],
): GbpPerformanceTotals {
  return days.reduce<GbpPerformanceTotals>(
    (totals, day) => ({
      impressions: totals.impressions + day.impressions,
      impressionsSearch: totals.impressionsSearch + day.impressionsSearch,
      impressionsMaps: totals.impressionsMaps + day.impressionsMaps,
      websiteClicks: totals.websiteClicks + day.websiteClicks,
      callClicks: totals.callClicks + day.callClicks,
      directionRequests: totals.directionRequests + day.directionRequests,
      messagingClicks: totals.messagingClicks + day.messagingClicks,
      bookings: totals.bookings + day.bookings,
      foodMenuClicks: totals.foodMenuClicks + day.foodMenuClicks,
    }),
    { ...EMPTY_PERFORMANCE_TOTALS },
  );
}

export function buildPerformanceSnapshot(input: {
  startDate: string;
  endDate: string;
  series: GoogleDailyMetricSeries[];
  keywords: GbpSearchKeyword[];
  keywordsStart?: string;
  keywordsEnd?: string;
}): GbpPerformanceSnapshot {
  const days = new Map<string, GbpPerformanceDay>();
  let cursor = DateTime.fromISO(input.startDate, { zone: "utc" });
  const last = DateTime.fromISO(input.endDate, { zone: "utc" });

  while (cursor <= last) {
    const date = cursor.toISODate()!;
    days.set(date, emptyDay(date));
    cursor = cursor.plus({ days: 1 });
  }

  for (const series of input.series) {
    for (const point of series.timeSeries?.datedValues ?? []) {
      const date = formatGoogleDate(point.date);
      if (!date) continue;

      const day = days.get(date) ?? emptyDay(date);
      addMetric(day, series.dailyMetric, parseCount(point.value));
      days.set(date, day);
    }
  }

  const daily = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));

  return {
    startDate: input.startDate,
    endDate: input.endDate,
    totals: sumPerformanceDays(daily),
    daily,
    keywords: input.keywords,
    keywordsStart: input.keywordsStart,
    keywordsEnd: input.keywordsEnd,
  };
}

export function mapSearchKeyword(item: {
  searchKeyword?: string;
  insightsValue?: { value?: string; threshold?: string };
}): GbpSearchKeyword | undefined {
  const keyword = item.searchKeyword?.trim();
  if (!keyword) return undefined;

  const value =
    item.insightsValue?.value != null
      ? parseCount(item.insightsValue.value)
      : undefined;

  const threshold =
    item.insightsValue?.threshold != null
      ? parseCount(item.insightsValue.threshold)
      : undefined;

  return {
    keyword,
    ...(value != null ? { value } : {}),
    ...(threshold != null ? { threshold } : {}),
  };
}

export function slicePerformanceReport(
  snapshot: GbpPerformanceSnapshot | undefined,
  days: 7 | 30,
  extras: {
    available: boolean;
    reason?: string;
    fetchedAt?: string;
    now?: DateTime;
  },
): GbpPerformanceReport {
  const range = performanceDateRange(days, extras.now);
  const daily = (snapshot?.daily ?? [])
    .filter((day) => day.date >= range.startDate && day.date <= range.endDate)
    .slice(-days);

  return {
    available: extras.available,
    reason: extras.reason,
    days,
    fetchedAt: extras.fetchedAt,
    startDate: daily[0]?.date ?? range.startDate,
    endDate: daily[daily.length - 1]?.date ?? range.endDate,
    totals: sumPerformanceDays(daily),
    daily,
    keywords: snapshot?.keywords ?? [],
    keywordsStart: snapshot?.keywordsStart,
    keywordsEnd: snapshot?.keywordsEnd,
  };
}

export function emptyPerformanceReport(
  days: 7 | 30,
  reason: string,
): GbpPerformanceReport {
  return slicePerformanceReport(undefined, days, {
    available: false,
    reason,
  });
}
