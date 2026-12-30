"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n, useLocale } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import {
  RadioButtonGroup,
  RadioButtonGroupItem,
} from "@hacado/ui/radio-button-group";
import { Skeleton } from "@hacado/ui/skeleton";
import { toast } from "@hacado/ui/sonner";
import {
  CalendarCheck,
  Eye,
  Globe,
  MessageCircle,
  Navigation,
  Phone,
  RefreshCw,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { DateTime } from "luxon";
import React from "react";
import type { GbpPerformanceReport, GbpPerformanceTotals } from "../models";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";
import {
  GoogleBusinessProfileKeywordList,
  GoogleBusinessProfilePerformanceCharts,
} from "./performance-charts";

const SECONDARY_METRICS = [
  {
    key: "messagingClicks",
    icon: MessageCircle,
  },
  {
    key: "bookings",
    icon: CalendarCheck,
  },
  {
    key: "foodMenuClicks",
    icon: UtensilsCrossed,
  },
] as const satisfies ReadonlyArray<{
  key: keyof GbpPerformanceTotals;
  icon: LucideIcon;
}>;

function formatShare(
  part: number,
  whole: number,
  label: (percent: string) => string,
): string | undefined {
  if (!whole) return undefined;

  return label(String(Math.round((part / whole) * 100)));
}

function formatRangeDate(date: string, locale: string): string {
  return DateTime.fromISO(date).toLocaleString(DateTime.DATE_MED, { locale });
}

export const GoogleBusinessProfilePerformancePanel: React.FC<{
  appId: string;
  disabled?: boolean;
  showTitle?: boolean;
}> = ({ appId, disabled, showTitle = true }) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const locale = useLocale();
  const [days, setDays] = React.useState<7 | 30>(30);
  const [report, setReport] = React.useState<
    GbpPerformanceReport | undefined
  >();

  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(
    async (nextDays: 7 | 30, refresh = false) => {
      setBusy(true);
      try {
        const data = await appsApi.callAdminApp<GbpPerformanceReport>(
          appId,
          "performance",
          {
            method: "GET",
            query: {
              days: nextDays,
              ...(refresh ? { refresh: "1" } : {}),
            },
          },
        );

        setReport(data);
      } catch (error) {
        console.error(error);
        toast.error(t("toast.request_error"));
      } finally {
        setBusy(false);
      }
    },
    [appId],
  );

  React.useEffect(() => {
    void load(days);
  }, [days, load]);

  const impressions = report?.totals.impressions ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          {showTitle ? (
            <h2 className="font-display text-xl font-medium tracking-tight">
              {t("form.performance.title")}
            </h2>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {t("form.performance.hint")}
          </p>
          {report?.available ? (
            <p className="text-xs text-muted-foreground">
              {t("form.performance.range", {
                start: formatRangeDate(report.startDate, locale),
                end: formatRangeDate(report.endDate, locale),
              })}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <RadioButtonGroup
            value={String(days)}
            joined
            disabled={disabled || busy}
            onValueChange={(value) => {
              if (value === "7" || value === "30") {
                setDays(Number(value) as 7 | 30);
              }
            }}
          >
            <RadioButtonGroupItem value="7" size="sm">
              {t("form.performance.last7")}
            </RadioButtonGroupItem>
            <RadioButtonGroupItem value="30" size="sm">
              {t("form.performance.last30")}
            </RadioButtonGroupItem>
          </RadioButtonGroup>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled || busy}
            onClick={() => void load(days, true)}
          >
            <RefreshCw className={cn("size-4", busy && "animate-spin")} />
            {t("form.performance.refresh")}
          </Button>
        </div>
      </div>
      {report?.available && report.reason ? (
        <p className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {t("form.performance.stale")}
        </p>
      ) : null}
      {!report && busy ? <PerformancePanelSkeleton /> : null}
      {report?.available ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <PerformanceKpi
              icon={Eye}
              label={t("form.performance.metrics.impressions")}
              value={impressions}
              detail={t("form.performance.searchMapsSplit", {
                search: report.totals.impressionsSearch.toLocaleString(),
                maps: report.totals.impressionsMaps.toLocaleString(),
              })}
            />
            <PerformanceKpi
              icon={Globe}
              label={t("form.performance.metrics.websiteClicks")}
              value={report.totals.websiteClicks}
              detail={formatShare(
                report.totals.websiteClicks,
                impressions,
                (percent) => t("form.performance.ofImpressions", { percent }),
              )}
            />
            <PerformanceKpi
              icon={Phone}
              label={t("form.performance.metrics.callClicks")}
              value={report.totals.callClicks}
              detail={formatShare(
                report.totals.callClicks,
                impressions,
                (percent) => t("form.performance.ofImpressions", { percent }),
              )}
            />
            <PerformanceKpi
              icon={Navigation}
              label={t("form.performance.metrics.directionRequests")}
              value={report.totals.directionRequests}
              detail={formatShare(
                report.totals.directionRequests,
                impressions,
                (percent) => t("form.performance.ofImpressions", { percent }),
              )}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {SECONDARY_METRICS.map((metric) => (
              <PerformanceKpi
                key={metric.key}
                icon={metric.icon}
                compact
                label={t(`form.performance.metrics.${metric.key}`)}
                value={report.totals[metric.key]}
              />
            ))}
          </div>
          {report.daily.length > 0 ? (
            <GoogleBusinessProfilePerformanceCharts
              daily={report.daily}
              days={days}
            />
          ) : null}
          <GoogleBusinessProfileKeywordList
            keywords={report.keywords}
            range={
              report.keywordsStart && report.keywordsEnd
                ? {
                    start: report.keywordsStart,
                    end: report.keywordsEnd,
                  }
                : undefined
            }
          />
        </>
      ) : report ? (
        <div className="rounded-2xl border border-border/70 bg-card px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {t("form.performance.unavailable")}
          </p>
        </div>
      ) : null}
    </div>
  );
};

function PerformanceKpi({
  icon: Icon,
  label,
  value,
  detail,
  compact = false,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  detail?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-border/70 bg-card",
        compact ? "px-4 py-3" : "px-4 py-4",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/5 text-primary",
          compact ? "size-8" : "size-10",
        )}
      >
        <Icon className={compact ? "size-3.5" : "size-4"} strokeWidth={1.5} />
      </div>
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </p>
        <p
          className={cn(
            "font-display font-medium tracking-tight tabular-nums text-foreground",
            compact ? "text-xl" : "text-3xl",
          )}
        >
          {value.toLocaleString()}
        </p>
        {detail ? (
          <p className="text-sm text-muted-foreground">{detail}</p>
        ) : null}
      </div>
    </div>
  );
}

function PerformancePanelSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
