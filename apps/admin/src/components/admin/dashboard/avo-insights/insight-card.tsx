"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import type { InsightFact, InsightView } from "@hacado/types/avo-insights";
import { visibleInsightFacts } from "@hacado/types/avo-insights";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useTimeZone } from "@hacado/ui/context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { durationToTime } from "@hacado/utils/time";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  MoreHorizontal,
  RotateCcw,
  X,
} from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { insightFactHref } from "./fact-link";
import { InsightStatusBadge } from "./status-badge";

const sourceLabels: Record<string, string> = {
  appointment: "reviewAppointment",
  customer: "reviewCustomer",
  "gift-card": "reviewGiftCard",
  "customer-package": "reviewPackage",
};

export function InsightCard({
  insight,
  title,
  relatedTitles,
  href,
  compact,
  busy,
  view,
  formatFact,
  factLabel,
  onPreference,
}: {
  insight: InsightView;
  title: string;
  relatedTitles: string[];
  href: string;
  compact: boolean;
  busy: boolean;
  view: string;
  formatFact: (fact: InsightFact) => string;
  factLabel: (key: string, fact: InsightFact) => string;
  onPreference: (
    action: "dismiss" | "snooze" | "restore",
    duration?: "tomorrow" | "three-days" | "next-week",
  ) => void;
}) {
  const t = useI18n("admin");
  const tAll = useI18n();
  const locale = useLocale();
  const timeZone = useTimeZone();
  const titleId = useId();
  const label = (key: string) => t(`avoInsights.${key}` as never) as string;
  const facts = visibleInsightFacts(insight.facts);
  const visible = new Map(facts);
  const primary =
    facts.find(
      ([key, fact]) => key === "balance" && fact.format === "currency",
    ) ?? facts.find(([, fact]) => fact.format === "currency");

  const total =
    primary?.[0] === "balance" && visible.get("amount")?.format === "currency"
      ? visible.get("amount")
      : undefined;

  const linkedFact = (text: string, href?: string) =>
    href ? (
      <Link
        href={href}
        className="relative z-20 text-primary underline decoration-primary/60 underline-offset-4 hover:decoration-primary focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {text}
      </Link>
    ) : (
      text
    );

  const customer = visible.get("customer");
  const service = visible.get("service");
  const member = visible.get("member");
  const date = visible.get("date");
  const duration = visible.get("duration");
  const used = new Set([
    ...(primary ? [primary[0]] : []),
    ...(total ? ["amount"] : []),
    "customer",
    "service",
    "member",
    "date",
    "duration",
  ]);

  const remaining = facts.filter(([key]) => !used.has(key));
  const source = insight.actions.find(
    (action) => action.kind === "link" && action.href,
  );

  const sourceLabel = source?.label
    ? tAll(source.label)
    : label(sourceLabels[insight.entityRefs[0]?.type ?? ""] ?? "reviewSource");

  let dateText = date ? formatFact(date) : undefined;
  if (date?.format === "datetime") {
    const parsed = new Date(date.value);
    if (!Number.isNaN(+parsed)) {
      dateText = new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone,
      }).format(parsed);
    }
  }

  const durationText =
    duration && typeof duration.value === "number"
      ? t("common.timeDuration", durationToTime(duration.value))
      : duration
        ? formatFact(duration)
        : undefined;

  return (
    <article className="group relative isolate flex min-w-0 flex-col gap-4 rounded-3xl border border-border/80 bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/30 hover:shadow-sm sm:p-6">
      <Link
        href={href}
        aria-labelledby={titleId}
        className="absolute inset-0 z-10 rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      />
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <Badge
            variant="secondary"
            size="xs"
            className="px-2.5 py-1 font-normal"
          >
            {label(`categories.${insight.category}`)}
          </Badge>
          <InsightStatusBadge
            insight={insight}
            label={label}
            appearance="dot"
          />
        </div>
        <div className="relative z-20 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                className="size-8 text-muted-foreground"
                aria-label={label("cardActions")}
              >
                <MoreHorizontal className="size-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-64 rounded-2xl p-2"
            >
              <DropdownMenuItem asChild>
                <Link href={source?.href ?? href}>
                  {source ? sourceLabel : label("review")}
                  <ArrowRight className="ml-auto" />
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {insight.status === "active" && (
                <>
                  {view === "snoozed" || view === "dismissed" ? (
                    <DropdownMenuItem
                      disabled={busy}
                      onSelect={() => onPreference("restore")}
                    >
                      <RotateCcw />
                      {label("restore")}
                    </DropdownMenuItem>
                  ) : (
                    <>
                      <DropdownMenuLabel className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {label("snoozeMenuTitle")}
                      </DropdownMenuLabel>
                      <DropdownMenuItem
                        disabled={busy}
                        onSelect={() => onPreference("snooze")}
                      >
                        <Clock />
                        {label("snoozeTomorrow")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={busy}
                        onSelect={() => onPreference("snooze", "three-days")}
                      >
                        <CalendarDays />
                        {label("snoozeThreeDays")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={busy}
                        onSelect={() => onPreference("snooze", "next-week")}
                      >
                        <CalendarDays />
                        {label("snoozeNextWeek")}
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={busy}
                    className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                    onSelect={() => onPreference("dismiss")}
                  >
                    <X />
                    {label("dismissInsight")}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div
        className={
          compact
            ? "flex flex-col gap-3"
            : "flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
        }
      >
        <div className="min-w-0">
          <h3
            id={titleId}
            className={
              compact
                ? "font-display text-lg font-medium tracking-tight"
                : "font-display text-xl font-medium tracking-tight sm:text-2xl"
            }
          >
            {title}
          </h3>
          {relatedTitles.map((related, index) => (
            <p key={index} className="mt-1 text-sm text-muted-foreground">
              {related}
            </p>
          ))}
        </div>
        {primary && (
          <div className="flex shrink-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-display text-2xl font-medium tracking-tight tabular-nums">
              {formatFact(primary[1])}
            </span>
            <span className="text-sm text-muted-foreground">
              {total
                ? t("avoInsights.ofTotal", { total: formatFact(total) })
                : factLabel(primary[0], primary[1])}
            </span>
          </div>
        )}
      </div>
      <div className="mt-auto flex items-center gap-4 border-t border-border/70 pt-4">
        <div className="min-w-0 flex-1 space-y-3">
          {(customer || service || date || duration || member) && (
            <div
              className={
                compact
                  ? "flex flex-col gap-2 text-sm"
                  : "flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6"
              }
            >
              {(customer || service) && (
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                  {customer && (
                    <span className="font-semibold">
                      {linkedFact(
                        formatFact(customer),
                        insightFactHref(insight, "customer"),
                      )}
                    </span>
                  )}
                  {customer && service && (
                    <span aria-hidden className="text-muted-foreground">
                      &middot;
                    </span>
                  )}
                  {service && (
                    <span className="text-muted-foreground">
                      {linkedFact(
                        formatFact(service),
                        insightFactHref(insight, "service"),
                      )}
                    </span>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-muted-foreground">
                {dateText && (
                  <span>
                    {linkedFact(dateText, insightFactHref(insight, "date"))}
                    {durationText && <> ({durationText})</>}
                  </span>
                )}
                {!dateText && durationText && <span>{durationText}</span>}
                {member && (
                  <>
                    {(dateText || durationText) && (
                      <span aria-hidden>&middot;</span>
                    )}
                    <span>
                      {linkedFact(
                        formatFact(member),
                        insightFactHref(insight, "member"),
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
          {remaining.length > 0 && (
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {remaining.map(([key, fact]) => (
                <div key={key} className="min-w-0">
                  <dt className="inline text-muted-foreground">
                    {factLabel(key, fact)}:{" "}
                  </dt>
                  <dd className="inline break-words">
                    {linkedFact(
                      formatFact(fact),
                      insightFactHref(insight, key),
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {insight.stale && (
            <p className="text-xs text-amber-700">{label("stale")}</p>
          )}
        </div>
        <ArrowRight
          className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1"
          aria-hidden
        />
      </div>
    </article>
  );
}
