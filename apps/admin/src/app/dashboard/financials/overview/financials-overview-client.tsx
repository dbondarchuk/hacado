"use client";

import { useI18n } from "@hacado/i18n/client";
import type { AdminKeys } from "@hacado/i18n/keys";
import type { BookingStep } from "@hacado/types/booking";
import type {
  BookingConversionStats,
  BookingStats,
  BookingStatsOverTime,
  BookingStepBreakdown,
  CustomerDataPoint,
  FinancialMetrics,
  RevenueDataPoint,
  ServiceDataPoint,
} from "@hacado/types/financials";
import type { DateRange } from "@hacado/types/general";
import { HeaderActionButtonsPortal } from "@hacado/ui-admin-kit/page";
import { cn } from "@hacado/ui/cn";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { CalendarDateRangePicker } from "@hacado/ui/date-range-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { Skeleton } from "@hacado/ui/skeleton";
import { DateTime } from "luxon";
import { useQueryState } from "nuqs";
import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { financialOverviewSearchParams } from "./search-params";

const getConvertedToLabelKey = (convertedTo: string): AdminKeys => {
  return `financialOverview.view.bookingTracking.convertedTo.${convertedTo}` as AdminKeys;
};

const getConvertedToRootLabelKey = (convertedTo: string): AdminKeys => {
  return `bookingTracking.convertedTo.${convertedTo}` as AdminKeys;
};

const dateRangeOptions = [
  "thisMonth",
  "lastMonth",
  "thisWeek",
  "lastWeek",
  "thisYear",
  "lastYear",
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
    case "allTime":
    default:
      return {
        start: now.minus({ years: 10 }).toJSDate(),
        end: now.plus({ years: 10 }).toJSDate(),
      };
  }
};

type FinancialsTabProps =
  | {
      financialMetrics: FinancialMetrics;
      revenueOverTime: RevenueDataPoint[];
      serviceDistribution: ServiceDataPoint[];
      customerData: CustomerDataPoint[];
      bookingStats: BookingStats;
      abandonmentBookingStepBreakdown: BookingStepBreakdown;
      enteredBookingStepBreakdown: BookingStepBreakdown;
      bookingStatsOverTime: BookingStatsOverTime;
      bookingConversionStats: BookingConversionStats;
      loading?: false;
    }
  | {
      loading: true;
      financialMetrics?: never;
      revenueOverTime?: never;
      serviceDistribution?: never;
      customerData?: never;
      bookingStats?: never;
      abandonmentBookingStepBreakdown?: never;
      enteredBookingStepBreakdown?: never;
      bookingStatsOverTime?: never;
      bookingConversionStats?: never;
    };

const tooltipContentStyle = {
  backgroundColor: "hsl(var(--background))",
  color: "hsl(var(--foreground))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "0.75rem",
  boxShadow: "0 8px 24px hsl(var(--foreground) / 0.06)",
};

const chart = {
  ink: "hsl(var(--chart-1))",
  brand: "hsl(var(--chart-2))",
  muted: "hsl(var(--chart-3))",
  soft: "hsl(var(--chart-4))",
  warm: "hsl(var(--chart-5))",
  destructive: "hsl(var(--destructive))",
  primary: "hsl(var(--primary))",
} as const;

const seriesPalette = [
  chart.brand,
  chart.ink,
  chart.warm,
  chart.soft,
  chart.muted,
] as const;

const seriesColor = (index: number) =>
  seriesPalette[index % seriesPalette.length];

const axisTick = { fontSize: 11, fill: "hsl(var(--muted-foreground))" };
const legendStyle = { fontSize: 12, color: "hsl(var(--muted-foreground))" };

function MetricTile({
  label,
  value,
  loading,
  accentClassName,
}: {
  label: string;
  value: React.ReactNode;
  loading?: boolean;
  accentClassName: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card px-4 py-4">
      <div
        className={cn(
          "absolute inset-y-3 left-0 w-1 rounded-full",
          accentClassName,
        )}
      />
      <div className="space-y-1 pl-2">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </p>
        {loading ? (
          <Skeleton className="h-9 w-24" />
        ) : (
          <p className="font-display text-3xl font-medium tracking-tight tabular-nums text-foreground">
            {value}
          </p>
        )}
      </div>
    </div>
  );
}

function ChartPanel({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border/70 bg-card p-4",
        className,
      )}
    >
      <p className="mb-3 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  );
}

const bookingStepLabels: Record<BookingStep, AdminKeys> = {
  OPTIONS_REQUESTED:
    "financialOverview.view.bookingTracking.bookingSteps.optionsRequested",
  SERVICE_SELECTED:
    "financialOverview.view.bookingTracking.bookingSteps.serviceSelected",
  SPECIALIST_SELECTED:
    "financialOverview.view.bookingTracking.bookingSteps.specialistSelected",
  ADDON_SELECTED:
    "financialOverview.view.bookingTracking.bookingSteps.addonSelected",
  AVAILABILITY_CHECKED:
    "financialOverview.view.bookingTracking.bookingSteps.availabilityChecked",
  AVAILABILITY_SELECTED:
    "financialOverview.view.bookingTracking.bookingSteps.availabilitySelected",
  DUPLICATE_CHECKED:
    "financialOverview.view.bookingTracking.bookingSteps.duplicateChecked",
  OTP_REQUESTED:
    "financialOverview.view.bookingTracking.bookingSteps.otpRequested",
  OTP_VERIFIED:
    "financialOverview.view.bookingTracking.bookingSteps.otpVerified",
  PAYMENT_CHECKED:
    "financialOverview.view.bookingTracking.bookingSteps.paymentChecked",
  PAYMENT_SUCCESS:
    "financialOverview.view.bookingTracking.bookingSteps.paymentSuccess",
  PAYMENT_FAILED:
    "financialOverview.view.bookingTracking.bookingSteps.paymentFailed",
  FORM_FILLED: "financialOverview.view.bookingTracking.bookingSteps.formFilled",
  BOOKING_CONVERTED:
    "financialOverview.view.bookingTracking.bookingSteps.bookingConverted",
};

export const FinancialsOverviewClient: React.FC<FinancialsTabProps> = ({
  financialMetrics,
  revenueOverTime,
  serviceDistribution,
  customerData,
  bookingStats,
  abandonmentBookingStepBreakdown,
  enteredBookingStepBreakdown,
  bookingStatsOverTime,
  bookingConversionStats,
  loading,
}) => {
  const t = useI18n("admin");

  const tAdmin = useI18n("admin");

  const bookingStepLabel = (step: string) => {
    const key = bookingStepLabels[step as BookingStep];
    return key ? t(key) : step;
  };

  const currencyFormat = useCurrencyFormat();
  const timeZone = useTimeZone();

  const formatChartDate = (dateString: string) => {
    return DateTime.fromISO(dateString, { zone: timeZone }).toLocaleString(
      DateTime.DATE_SHORT,
    );
  };

  const [start, setStart] = useQueryState(
    "start",
    financialOverviewSearchParams.start
      .withOptions({ shallow: false })
      // Default to current month if no start or end date is provided
      // This is done here and not in the search-params.ts file because
      // if deployment was done in last month, server will keep the last month's dates for default
      .withDefault(
        DateTime.now().setZone(timeZone).startOf("month").toJSDate(),
      ),
  );

  const [end, setEnd] = useQueryState(
    "end",
    financialOverviewSearchParams.end
      .withOptions({ shallow: false })
      // Default to current month if no start or end date is provided
      // This is done here and not in the search-params.ts file because
      // if deployment was done in last month, server will keep the last month's dates for default
      .withDefault(DateTime.now().setZone(timeZone).endOf("month").toJSDate()),
  );

  const [timeGrouping, setTimeGrouping] = useQueryState(
    "timeGrouping",
    financialOverviewSearchParams.timeGrouping.withOptions({ shallow: false }),
  );

  const handleCalendarChange = (range?: DateRange) => {
    setStart(range?.start || null);
    setEnd(range?.end || null);
  };

  // Format revenue data for charts
  const chartData = revenueOverTime?.map((point) => ({
    ...point,
    date: formatChartDate(point.date),
  }));

  const customerDataChart = customerData?.map((point) => ({
    ...point,
    date: formatChartDate(point.date),
  }));

  const bookingStatsChart =
    bookingStatsOverTime?.map((point) => ({
      ...point,
      date: formatChartDate(point.date),
    })) || [];

  const getConvertedToLabel = (convertedTo: string) => {
    const nestedKey = getConvertedToLabelKey(convertedTo);
    if (tAdmin.has(nestedKey)) return tAdmin(nestedKey);

    const rootKey = getConvertedToRootLabelKey(convertedTo);
    if (tAdmin.has(rootKey)) return tAdmin(rootKey);

    return convertedTo;
  };

  const renderTimeGroupingSelect = (className?: string) => (
    <Select
      value={timeGrouping || "day"}
      onValueChange={(value) => setTimeGrouping(value)}
    >
      <SelectTrigger size="sm" className={className}>
        <SelectValue
          placeholder={t("financialOverview.view.timeGrouping.label")}
        />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="day">
          {t("financialOverview.view.timeGrouping.daily")}
        </SelectItem>
        <SelectItem value="week">
          {t("financialOverview.view.timeGrouping.weekly")}
        </SelectItem>
        <SelectItem value="month">
          {t("financialOverview.view.timeGrouping.monthly")}
        </SelectItem>
      </SelectContent>
    </Select>
  );

  const renderDateRangePicker = (className?: string) => (
    <CalendarDateRangePicker
      className={className}
      range={{
        start: start
          ? DateTime.fromJSDate(start).setZone(timeZone).toJSDate()
          : undefined,
        end: end
          ? DateTime.fromJSDate(end).setZone(timeZone).toJSDate()
          : undefined,
      }}
      rangeOptions={dateRangeOptions.map((option) => ({
        label: t(`financialOverview.view.rangeOptions.${option}`),
        name: option,
        value: getDateRange(option, timeZone),
      }))}
      onChange={handleCalendarChange}
      timeZone={timeZone}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <HeaderActionButtonsPortal>
        <div className="hidden w-32 md:block">
          {renderTimeGroupingSelect("px-2.5 text-sm")}
        </div>
        <div className="hidden md:block">
          {renderDateRangePicker("h-8 px-2.5 text-sm")}
        </div>
      </HeaderActionButtonsPortal>
      <div className="-mx-4 -mt-4 flex items-center gap-2 border-b border-border px-4 pb-2 md:hidden md:-mx-6 md:px-6">
        <div className="w-28 shrink-0">
          {renderTimeGroupingSelect("h-8 px-2.5 text-sm")}
        </div>
        <div className="min-w-0 flex-1">
          {renderDateRangePicker("h-8 w-full px-2.5 text-sm")}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <MetricTile
            label={t("financialOverview.view.estimatedRevenue")}
            loading={loading}
            accentClassName="bg-[hsl(var(--chart-2))]"
            value={
              financialMetrics
                ? currencyFormat(financialMetrics.estimatedRevenue)
                : null
            }
          />
          <MetricTile
            label={t("financialOverview.view.totalPayments")}
            loading={loading}
            accentClassName="bg-[hsl(var(--chart-1))]"
            value={
              financialMetrics
                ? currencyFormat(financialMetrics.totalPayments)
                : null
            }
          />
          <MetricTile
            label={t("financialOverview.view.netPayments")}
            loading={loading}
            accentClassName="bg-[hsl(var(--chart-5))]"
            value={
              financialMetrics
                ? currencyFormat(financialMetrics.netPayments)
                : null
            }
          />
          <MetricTile
            label={t("financialOverview.view.activeAppointments")}
            loading={loading}
            accentClassName="bg-[hsl(var(--chart-4))]"
            value={financialMetrics?.activeAppointments ?? null}
          />
          <MetricTile
            label={t("financialOverview.view.canceledAppointments")}
            loading={loading}
            accentClassName="bg-destructive"
            value={financialMetrics?.canceledAppointments ?? null}
          />
          <MetricTile
            label={t("financialOverview.view.noShowAppointments")}
            loading={loading}
            accentClassName="bg-[hsl(var(--chart-3))]"
            value={financialMetrics?.noShowAppointments ?? null}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <ChartPanel title={t("financialOverview.view.revenueAndPayments")}>
            <div className="h-[320px] w-full sm:h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                {loading ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <LineChart data={chartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis
                      dataKey="date"
                      tick={axisTick}
                      angle={-45}
                      textAnchor="end"
                      height={60}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={axisTick}
                      axisLine={false}
                      tickLine={false}
                      width={64}
                      tickFormatter={(value) => currencyFormat(value as number)}
                    />
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      formatter={(value, name) => [
                        currencyFormat(value as number),
                        name === "estimatedRevenue"
                          ? t("financialOverview.view.estimatedRevenue")
                          : name === "totalPayments"
                            ? t("financialOverview.view.totalPayments")
                            : name === "netPayments"
                              ? t("financialOverview.view.netPayments")
                              : name,
                      ]}
                      labelFormatter={(label) => `Date: ${label}`}
                    />
                    <Legend wrapperStyle={legendStyle} />
                    <Line
                      type="monotone"
                      dataKey="estimatedRevenue"
                      stroke={chart.brand}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      name={t("financialOverview.view.estimatedRevenue")}
                    />
                    <Line
                      type="monotone"
                      dataKey="totalPayments"
                      stroke={chart.ink}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      name={t("financialOverview.view.totalPayments")}
                    />
                    <Line
                      type="monotone"
                      dataKey="netPayments"
                      stroke={chart.warm}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      name={t("financialOverview.view.netPayments")}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </ChartPanel>

          <ChartPanel
            title={t("financialOverview.view.appointmentStatusDistribution")}
          >
            <div className="h-[320px] w-full sm:h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                {loading ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <LineChart data={chartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis
                      dataKey="date"
                      tick={axisTick}
                      angle={-45}
                      textAnchor="end"
                      height={60}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={axisTick}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      formatter={(value, name) => [
                        value,
                        name === "confirmedAppointments"
                          ? t("financialOverview.view.confirmedAppointments")
                          : name === "noShowAppointments"
                            ? t("financialOverview.view.noShowAppointments")
                            : name === "canceledAppointments"
                              ? t("financialOverview.view.canceledAppointments")
                              : name === "declinedAppointments"
                                ? t(
                                    "financialOverview.view.declinedAppointments",
                                  )
                                : name,
                      ]}
                      labelFormatter={(label) => `Date: ${label}`}
                    />
                    <Legend wrapperStyle={legendStyle} />
                    <Line
                      type="monotone"
                      dataKey="confirmedAppointments"
                      stroke={chart.brand}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      name={t("financialOverview.view.confirmedAppointments")}
                    />
                    <Line
                      type="monotone"
                      dataKey="noShowAppointments"
                      stroke={chart.muted}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      name={t("financialOverview.view.noShowAppointments")}
                    />
                    <Line
                      type="monotone"
                      dataKey="canceledAppointments"
                      stroke={chart.warm}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      name={t("financialOverview.view.canceledAppointments")}
                    />
                    <Line
                      type="monotone"
                      dataKey="declinedAppointments"
                      stroke={chart.destructive}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      name={t("financialOverview.view.declinedAppointments")}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </ChartPanel>

          <ChartPanel title={t("financialOverview.view.serviceDistribution")}>
            <div className="h-[280px] w-full sm:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                {loading ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <PieChart>
                    <Pie
                      data={serviceDistribution}
                      dataKey="count"
                      nameKey="serviceName"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={92}
                      paddingAngle={2}
                      stroke="hsl(var(--background))"
                      strokeWidth={2}
                    >
                      {serviceDistribution.map((entry, index) => (
                        <Cell
                          key={`cell-${entry.serviceName}-${index}`}
                          fill={seriesColor(index)}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      formatter={(value, name, props) => (
                        <div className="flex flex-col text-foreground">
                          <span>
                            {t("financialOverview.view.appointmentsCount", {
                              count: value,
                            })}
                          </span>
                          <span>
                            {t(
                              "financialOverview.view.estimatedRevenueFormat",
                              {
                                revenue: currencyFormat(props.payload.revenue),
                              },
                            )}
                          </span>
                        </div>
                      )}
                      labelFormatter={(label) => `${label}`}
                      separator=":"
                      itemStyle={{ color: "var(--foreground)" }}
                    />
                    <Legend wrapperStyle={legendStyle} />
                  </PieChart>
                )}
              </ResponsiveContainer>
            </div>
          </ChartPanel>

          <ChartPanel
            title={t("financialOverview.view.customerAcquisitionVsRetention")}
          >
            <div className="h-[280px] w-full sm:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                {loading ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <AreaChart data={customerDataChart}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis
                      dataKey="date"
                      tick={axisTick}
                      angle={-45}
                      textAnchor="end"
                      height={60}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={axisTick}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <Tooltip
                      contentStyle={tooltipContentStyle}
                      formatter={(value, name) => [
                        value,
                        name === "newCustomers"
                          ? "New Customers"
                          : name === "returningCustomers"
                            ? "Returning Customers"
                            : name,
                      ]}
                      labelFormatter={(label) => `Date: ${label}`}
                    />
                    <Legend wrapperStyle={legendStyle} />
                    <Area
                      type="monotone"
                      dataKey="newCustomers"
                      stackId="1"
                      stroke={chart.ink}
                      fill={chart.ink}
                      fillOpacity={0.18}
                      name="New Customers"
                    />
                    <Area
                      type="monotone"
                      dataKey="returningCustomers"
                      stackId="1"
                      stroke={chart.brand}
                      fill={chart.brand}
                      fillOpacity={0.28}
                      name="Returning Customers"
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </ChartPanel>
        </div>

        {/* Booking Tracking Section */}
        <div className="flex flex-col gap-4">
          <h3 className="font-display text-xl font-medium tracking-tight text-foreground">
            {t("financialOverview.view.bookingTracking.title")}
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <MetricTile
              label={t("financialOverview.view.bookingTracking.totalBookings")}
              loading={loading}
              accentClassName="bg-[hsl(var(--chart-1))]"
              value={bookingStats?.total || 0}
            />
            <MetricTile
              label={t("financialOverview.view.bookingTracking.converted")}
              loading={loading}
              accentClassName="bg-[hsl(var(--chart-2))]"
              value={bookingStats?.converted || 0}
            />
            <MetricTile
              label={t("financialOverview.view.bookingTracking.abandoned")}
              loading={loading}
              accentClassName="bg-destructive"
              value={bookingStats?.abandoned || 0}
            />
            <MetricTile
              label={t("financialOverview.view.bookingTracking.conversionRate")}
              loading={loading}
              accentClassName="bg-[hsl(var(--chart-4))]"
              value={
                bookingStats?.conversionRate
                  ? `${bookingStats.conversionRate.toFixed(1)}%`
                  : "0%"
              }
            />
            <MetricTile
              label={t(
                "financialOverview.view.bookingTracking.abandonmentRate",
              )}
              loading={loading}
              accentClassName="bg-[hsl(var(--chart-5))]"
              value={
                bookingStats?.abandonmentRate
                  ? `${bookingStats.abandonmentRate.toFixed(1)}%`
                  : "0%"
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ChartPanel
              title={t(
                "financialOverview.view.bookingTracking.completionVsAbandonment",
              )}
            >
              <div className="h-[320px] w-full sm:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  {loading ? (
                    <Skeleton className="h-full w-full" />
                  ) : (
                    <LineChart data={bookingStatsChart}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="hsl(var(--border))"
                      />
                      <XAxis
                        dataKey="date"
                        tick={axisTick}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={axisTick}
                        axisLine={false}
                        tickLine={false}
                        width={36}
                      />
                      <Tooltip
                        contentStyle={tooltipContentStyle}
                        formatter={(value, name) => [
                          value,
                          name === "abandoned"
                            ? t(
                                "financialOverview.view.bookingTracking.abandoned",
                              )
                            : name === "converted"
                              ? t(
                                  "financialOverview.view.bookingTracking.converted",
                                )
                              : name === "total"
                                ? t(
                                    "financialOverview.view.bookingTracking.totalBookings",
                                  )
                                : name,
                        ]}
                        labelFormatter={(label) => `Date: ${label}`}
                      />
                      <Legend wrapperStyle={legendStyle} />
                      <Line
                        type="monotone"
                        dataKey="abandoned"
                        stroke={chart.destructive}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4 }}
                        name={t(
                          "financialOverview.view.bookingTracking.abandoned",
                        )}
                      />
                      <Line
                        type="monotone"
                        dataKey="converted"
                        stroke={chart.brand}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4 }}
                        name={t(
                          "financialOverview.view.bookingTracking.converted",
                        )}
                      />
                      <Line
                        type="monotone"
                        dataKey="total"
                        stroke={chart.muted}
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                        activeDot={{ r: 4 }}
                        name={t(
                          "financialOverview.view.bookingTracking.totalBookings",
                        )}
                      />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            </ChartPanel>

            <ChartPanel
              title={t(
                "financialOverview.view.bookingTracking.enteredByStep.title",
              )}
            >
              <div className="h-[320px] w-full sm:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  {loading ? (
                    <Skeleton className="h-full w-full" />
                  ) : enteredBookingStepBreakdown &&
                    enteredBookingStepBreakdown.length > 0 ? (
                    <BarChart
                      data={enteredBookingStepBreakdown.map((item) => ({
                        ...item,
                        label: bookingStepLabel(item.step),
                      }))}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="hsl(var(--border))"
                      />
                      <XAxis
                        dataKey="label"
                        tick={axisTick}
                        angle={-45}
                        textAnchor="end"
                        height={80}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={axisTick}
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        width={36}
                      />
                      <Tooltip
                        contentStyle={tooltipContentStyle}
                        formatter={(value) => [
                          t(
                            "financialOverview.view.bookingTracking.enteredByStep.count",
                            { count: value },
                          ),
                          t(
                            "financialOverview.view.bookingTracking.enteredByStep.title",
                          ),
                        ]}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {enteredBookingStepBreakdown.map((entry, index) => (
                          <Cell
                            key={`entered-${entry.step}`}
                            fill={seriesColor(index)}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      {t(
                        "financialOverview.view.bookingTracking.enteredByStep.noData",
                      )}
                    </div>
                  )}
                </ResponsiveContainer>
              </div>
            </ChartPanel>

            <ChartPanel
              title={t(
                "financialOverview.view.bookingTracking.abandonmentByStep.title",
              )}
            >
              <div className="h-[320px] w-full sm:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  {loading ? (
                    <Skeleton className="h-full w-full" />
                  ) : abandonmentBookingStepBreakdown &&
                    abandonmentBookingStepBreakdown.length > 0 ? (
                    <PieChart>
                      <Pie
                        data={abandonmentBookingStepBreakdown.map((entry) => ({
                          ...entry,
                          name: bookingStepLabel(entry.step),
                        }))}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={64}
                        outerRadius={100}
                        paddingAngle={2}
                        stroke="hsl(var(--background))"
                        strokeWidth={2}
                      >
                        {abandonmentBookingStepBreakdown.map((entry, index) => (
                          <Cell
                            key={`abandon-${entry.step}`}
                            fill={seriesColor(index)}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipContentStyle}
                        formatter={(value, name, props) => {
                          return [
                            <div className="flex flex-col text-foreground">
                              <span>
                                {t(
                                  "financialOverview.view.bookingTracking.abandonmentByStep.count",
                                  {
                                    count: value,
                                  },
                                )}
                              </span>
                              <span>
                                {t(
                                  "financialOverview.view.bookingTracking.abandonmentByStep.percentage",
                                  {
                                    percentage:
                                      props.payload.percentage.toFixed(1),
                                  },
                                )}
                              </span>
                            </div>,
                            bookingStepLabel(props.payload.step),
                          ];
                        }}
                        labelFormatter={(label) => `${label}`}
                        separator=":"
                        itemStyle={{ color: "var(--foreground)" }}
                      />
                      <Legend wrapperStyle={legendStyle} />
                    </PieChart>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      {t(
                        "financialOverview.view.bookingTracking.abandonmentByStep.noData",
                      )}
                    </div>
                  )}
                </ResponsiveContainer>
              </div>
            </ChartPanel>

            <ChartPanel
              title={t(
                "financialOverview.view.bookingTracking.conversionByType.title",
              )}
            >
              <div className="h-[320px] w-full sm:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  {loading ? (
                    <Skeleton className="h-full w-full" />
                  ) : bookingConversionStats &&
                    bookingConversionStats.byType.length > 0 ? (
                    <PieChart>
                      <Pie
                        data={bookingConversionStats.byType.map((entry) => ({
                          ...entry,
                          name: getConvertedToLabel(entry.convertedTo),
                        }))}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={64}
                        outerRadius={100}
                        paddingAngle={2}
                        stroke="hsl(var(--background))"
                        strokeWidth={2}
                      >
                        {bookingConversionStats.byType.map((entry, index) => (
                          <Cell
                            key={`convert-${entry.convertedTo}`}
                            fill={seriesColor(index)}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipContentStyle}
                        formatter={(value, name, props) => {
                          return [
                            <div className="flex flex-col text-foreground">
                              <span>
                                {t(
                                  "financialOverview.view.bookingTracking.conversionByType.count",
                                  {
                                    count: value,
                                  },
                                )}
                              </span>
                              <span>
                                {t(
                                  "financialOverview.view.bookingTracking.conversionByType.percentage",
                                  {
                                    percentage:
                                      props.payload.percentage.toFixed(1),
                                  },
                                )}
                              </span>
                            </div>,
                            getConvertedToLabel(props.payload.convertedTo),
                          ];
                        }}
                        labelFormatter={(label) => `${label}`}
                        separator=":"
                        itemStyle={{ color: "var(--foreground)" }}
                      />
                      <Legend wrapperStyle={legendStyle} />
                    </PieChart>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      {t(
                        "financialOverview.view.bookingTracking.conversionByType.noData",
                      )}
                    </div>
                  )}
                </ResponsiveContainer>
              </div>
            </ChartPanel>
          </div>
        </div>
      </div>
    </div>
  );
};
