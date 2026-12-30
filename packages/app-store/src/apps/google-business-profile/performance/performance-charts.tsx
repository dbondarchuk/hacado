"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import type { ChartConfig } from "@hacado/ui/chart";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@hacado/ui/chart";
import { DateTime } from "luxon";
import type { FC, ReactNode } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import type { GbpPerformanceDay, GbpSearchKeyword } from "../models";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

function formatDayLabel(date: string, days: 7 | 30, locale: string): string {
  return DateTime.fromISO(date).toFormat(days === 7 ? "ccc" : "LLL d", {
    locale,
  });
}

function formatDayTooltip(date: string, locale: string): string {
  return DateTime.fromISO(date).toLocaleString(DateTime.DATE_MED, { locale });
}

export const GoogleBusinessProfilePerformanceCharts: FC<{
  daily: GbpPerformanceDay[];
  days: 7 | 30;
}> = ({ daily, days }) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const locale = useLocale();

  const chartData = daily.map((day) => ({
    ...day,
    label: formatDayLabel(day.date, days, locale),
  }));

  const impressionsConfig = {
    impressionsSearch: {
      label: t("form.performance.metrics.impressionsSearch"),
      color: "hsl(var(--chart-1))",
    },
    impressionsMaps: {
      label: t("form.performance.metrics.impressionsMaps"),
      color: "hsl(var(--chart-2))",
    },
  } satisfies ChartConfig;

  const actionsConfig = {
    websiteClicks: {
      label: t("form.performance.metrics.websiteClicks"),
      color: "hsl(var(--chart-1))",
    },
    callClicks: {
      label: t("form.performance.metrics.callClicks"),
      color: "hsl(var(--chart-2))",
    },
    directionRequests: {
      label: t("form.performance.metrics.directionRequests"),
      color: "hsl(var(--chart-3))",
    },
  } satisfies ChartConfig;

  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      <PerformanceChartCard title={t("form.performance.charts.impressions")}>
        <ChartContainer
          config={impressionsConfig}
          className="aspect-auto h-52 w-full"
        >
          <AreaChart data={chartData} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={24}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={32}
              tick={{ fontSize: 11 }}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_, payload) => {
                    const date = payload?.[0]?.payload?.date as
                      | string
                      | undefined;

                    return date ? formatDayTooltip(date, locale) : "";
                  }}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Area
              type="monotone"
              dataKey="impressionsSearch"
              stroke="var(--color-impressionsSearch)"
              fill="var(--color-impressionsSearch)"
              fillOpacity={0.3}
              stackId="impressions"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="impressionsMaps"
              stroke="var(--color-impressionsMaps)"
              fill="var(--color-impressionsMaps)"
              fillOpacity={0.3}
              stackId="impressions"
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      </PerformanceChartCard>
      <PerformanceChartCard title={t("form.performance.charts.actions")}>
        <ChartContainer
          config={actionsConfig}
          className="aspect-auto h-52 w-full"
        >
          <AreaChart data={chartData} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={24}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={32}
              tick={{ fontSize: 11 }}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_, payload) => {
                    const date = payload?.[0]?.payload?.date as
                      | string
                      | undefined;

                    return date ? formatDayTooltip(date, locale) : "";
                  }}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Area
              type="monotone"
              dataKey="websiteClicks"
              stroke="var(--color-websiteClicks)"
              fill="var(--color-websiteClicks)"
              fillOpacity={0.2}
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="callClicks"
              stroke="var(--color-callClicks)"
              fill="var(--color-callClicks)"
              fillOpacity={0.2}
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="directionRequests"
              stroke="var(--color-directionRequests)"
              fill="var(--color-directionRequests)"
              fillOpacity={0.2}
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      </PerformanceChartCard>
    </div>
  );
};

function PerformanceChartCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4">
      <p className="mb-3 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  );
}

export const GoogleBusinessProfileKeywordList: FC<{
  keywords: GbpSearchKeyword[];
  range?: { start: string; end: string };
}> = ({ keywords, range }) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const max = Math.max(
    ...keywords.map((item) => item.value ?? item.threshold ?? 0),
    1,
  );

  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
        {t("form.performance.keywords")}
      </p>
      {range ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("form.performance.keywordsRange", {
            start: range.start,
            end: range.end,
          })}
        </p>
      ) : null}
      {keywords.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("form.performance.keywordsEmpty")}
        </p>
      ) : (
        <ol className="mt-4 flex flex-col gap-3">
          {keywords.map((item) => {
            const width = ((item.value ?? item.threshold ?? 0) / max) * 100;

            return (
              <li key={item.keyword} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">{item.keyword}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {item.value != null
                      ? item.value.toLocaleString()
                      : t("form.performance.belowThreshold", {
                          threshold: String(item.threshold ?? 0),
                        })}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary/70"
                    style={{ width: `${Math.max(width, 4)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};
