import type {
  FinancialOverviewPeriod,
  TimeGrouping,
} from "@hacado/types/financials";
import type { DateRange } from "@hacado/types/general";
import type { IServicesContainer } from "@hacado/types/services";
import {
  defaultTimeGroupingForPeriod,
  resolveFinancialOverviewPeriodRanges,
} from "@hacado/utils/financial-overview-period";
import { parseIsoDate } from "./query-args";

const FINANCIAL_OVERVIEW_PERIODS = [
  "thisWeek",
  "lastWeek",
  "thisMonth",
  "lastMonth",
  "thisYear",
  "lastYear",
  "allTime",
] as const satisfies readonly FinancialOverviewPeriod[];

const TIME_GROUPINGS = ["day", "week", "month"] as const;

const FINANCIALS_OVERVIEW_HREF = "/dashboard/financials/overview";

export type ResolvedFinancialOverviewQuery = {
  period: FinancialOverviewPeriod | "custom";
  range?: DateRange;
  compareRange?: DateRange;
  timeGrouping: TimeGrouping;
  includeSeries: boolean;
};

function parsePeriod(value: unknown): FinancialOverviewPeriod {
  const raw = typeof value === "string" ? value.trim() : "";

  return (FINANCIAL_OVERVIEW_PERIODS as readonly string[]).includes(raw)
    ? (raw as FinancialOverviewPeriod)
    : "thisMonth";
}

function parseTimeGrouping(value: unknown): TimeGrouping | undefined {
  const raw = typeof value === "string" ? value.trim() : "";

  return (TIME_GROUPINGS as readonly string[]).includes(raw)
    ? (raw as TimeGrouping)
    : undefined;
}

function parseTopServicesLimit(value: unknown): number {
  const raw = typeof value === "number" ? value : Number.NaN;

  if (!Number.isFinite(raw)) return 5;

  return Math.min(20, Math.max(1, Math.floor(raw)));
}

function toIsoRange(range?: DateRange): { start?: string; end?: string } {
  return {
    start: range?.start?.toISOString(),
    end: range?.end?.toISOString(),
  };
}

/**
 * Turn a tool period (or explicit start/end) into the date window the payments
 * service expects. Named periods are resolved in the organization timezone
 * before the service is called.
 */
export function resolveFinancialOverviewQuery(
  args: Record<string, unknown>,
  timeZone: string,
): ResolvedFinancialOverviewQuery {
  const start = parseIsoDate(args.start);
  const end = parseIsoDate(args.end);
  const hasCustomRange = Boolean(start || end);
  const namedPeriod = parsePeriod(args.period);
  const resolved = hasCustomRange
    ? { range: { start, end }, compareRange: undefined }
    : resolveFinancialOverviewPeriodRanges(namedPeriod, timeZone);

  const period: FinancialOverviewPeriod | "custom" = hasCustomRange
    ? "custom"
    : namedPeriod;

  const includeSeries =
    typeof args.includeSeries === "boolean"
      ? args.includeSeries
      : period !== "allTime";

  return {
    period,
    range: resolved.range,
    compareRange: resolved.compareRange,
    timeGrouping:
      parseTimeGrouping(args.timeGrouping) ??
      defaultTimeGroupingForPeriod(period),
    includeSeries,
  };
}

async function organizationContext(services: IServicesContainer) {
  const general =
    await services.configurationService.getConfiguration("general");

  return {
    timeZone: general.timeZone || "UTC",
    currency: general.currency || "USD",
  };
}

export async function loadFinancialOverview(
  services: IServicesContainer,
  args: Record<string, unknown>,
) {
  const { timeZone, currency } = await organizationContext(services);
  const window = resolveFinancialOverviewQuery(args, timeZone);
  const overview = await services.paymentsService.getFinancialOverview({
    range: window.range,
    compareRange: window.compareRange,
    timeGrouping: window.timeGrouping,
  });

  const topServicesLimit = parseTopServicesLimit(args.topServicesLimit);

  return {
    period: window.period,
    timeZone,
    currency,
    range: toIsoRange(window.range),
    ...(window.compareRange
      ? { compareRange: toIsoRange(window.compareRange) }
      : {}),
    metrics: overview.metrics,
    ...(overview.priorMetrics ? { priorMetrics: overview.priorMetrics } : {}),
    ...(window.includeSeries
      ? { revenueOverTime: overview.revenueOverTime }
      : {}),
    topServices: overview.serviceDistribution.slice(0, topServicesLimit),
    href: FINANCIALS_OVERVIEW_HREF,
  };
}

export async function loadBookingTrackingOverview(
  services: IServicesContainer,
  args: Record<string, unknown>,
) {
  const { timeZone } = await organizationContext(services);
  const window = resolveFinancialOverviewQuery(args, timeZone);
  const tracking = await services.paymentsService.getBookingTrackingOverview({
    range: window.range,
    timeGrouping: window.timeGrouping,
  });

  return {
    period: window.period,
    timeZone,
    range: toIsoRange(window.range),
    stats: tracking.bookingStats,
    enteredByStep: tracking.enteredBookingStepBreakdown,
    abandonmentByStep: tracking.abandonmentBookingStepBreakdown,
    ...(window.includeSeries
      ? { overTime: tracking.bookingStatsOverTime }
      : {}),
    convertedTo: tracking.bookingConversionStats.byType,
    href: FINANCIALS_OVERVIEW_HREF,
  };
}
