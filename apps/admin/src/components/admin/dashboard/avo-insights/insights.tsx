"use client";
import { openAvo } from "@/components/admin/avo/open-avo";
import {
  avoInsights,
  type InsightDetailResponse,
  type InsightFeedResponse,
} from "@hacado/api-sdk/admin/avo-insights";
import { useI18n, useLocale } from "@hacado/i18n/client";
import type {
  InsightAsset,
  InsightFact,
  InsightMaterialReference,
  InsightView,
} from "@hacado/types/avo-insights";
import {
  insightCategories,
  visibleInsightFacts,
} from "@hacado/types/avo-insights";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import { TabEmptyState } from "@hacado/ui-admin-kit/page";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@hacado/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@hacado/ui/responsive-dialog";
import { toast } from "@hacado/ui/sonner";
import { formatInsightTimeList } from "@hacado/utils/insight-facts";
import { durationToTime } from "@hacado/utils/time";
import {
  ArrowUpRight,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { emailPreviewRevision } from "./email-preview-revision";
import { insightFactHref } from "./fact-link";
import { InsightCard } from "./insight-card";
import { InsightFilter } from "./insight-filter";
import { MaterialPicker } from "./material-picker";
import {
  useInsightMaterialProviders,
  type PendingMaterialPreparation,
} from "./material-providers";
import { planInsightMaterialReferences } from "./material-selection";
import { PreparationReview } from "./preparation-review";
import { AvoInsightsSkeleton } from "./skeleton";
import { InsightStatusBadge } from "./status-badge";

type Feed = InsightFeedResponse;
type Detail = InsightDetailResponse;

export function AvoInsights({
  compact = false,
  memberId,
  entityId,
  entityType,
  category: initialCategory,
}: {
  compact?: boolean;
  memberId?: string;
  entityId?: string;
  entityType?: string;
  category?: string;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();
  const tAll = useI18n();
  const displayFact = (fact: InsightFact, key?: string) => {
    const { value, format } = fact;
    if (key === "duration" && typeof value === "number") {
      return t("common.timeDuration", durationToTime(value));
    }

    if (format === "time-list" && typeof value === "string") {
      return formatInsightTimeList(value, locale, timeZone) ?? "";
    }

    if (format === "currency" && typeof value === "number") {
      return currencyFormat(value);
    }

    if (format === "percent" && typeof value === "number") {
      return new Intl.NumberFormat(locale, {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(value / 100);
    }

    if (format === "number" && typeof value === "number") {
      return new Intl.NumberFormat(locale).format(value);
    }

    if (format === "date" || format === "datetime") {
      const date = new Date(value);
      if (!Number.isNaN(+date)) {
        return new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          ...(format === "datetime" ? { timeStyle: "short" } : {}),
          timeZone:
            format === "date" &&
            typeof value === "string" &&
            !value.includes("T")
              ? "UTC"
              : timeZone,
        }).format(date);
      }
    }

    return String(value);
  };

  const label = (key: string) => t(`avoInsights.${key}` as never) as string;
  const factLabel = (key: string, fact: InsightFact) => {
    if (fact.label) {
      return tAll.has(fact.label as never)
        ? tAll(fact.label as never)
        : fact.label;
    }

    return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ");
  };

  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [page, setPage] = useState(1);
  const [confirmDismiss, setConfirmDismiss] = useState(false);
  const [feed, setFeed] = useState<Feed>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const view = compact ? "active" : (params.get("avoView") ?? "active");
  const category =
    initialCategory ?? (compact ? "all" : (params.get("avoCategory") ?? "all"));

  const [detail, setDetail] = useState<Detail>();
  const [historyPage, setHistoryPage] = useState(0);
  const [emailTemplateId, setEmailTemplateId] = useState<string>();
  const [previewVersion, setPreviewVersion] = useState(0);
  const [summaryBrief, setSummaryBrief] = useState("");
  const [selected, setSelected] = useState<InsightAsset[]>([]);
  const [brief, setBrief] = useState("");
  const [notice, setNotice] = useState("");
  const [resolveAfterAction, setResolveAfterAction] = useState(false);
  const resumePreparation = useRef<
    (
      pending: PendingMaterialPreparation,
      reference: InsightMaterialReference,
    ) => void
  >(() => {});

  const materialProviders = useInsightMaterialProviders((pending, reference) =>
    resumePreparation.current(pending, reference),
  );

  const materialProvidersRef = useRef(materialProviders);
  materialProvidersRef.current = materialProviders;

  const load = useCallback(async () => {
    try {
      setFeed(
        await avoInsights.list({
          view,
          category,
          page: String(compact ? 1 : page),
          limit: String(compact ? 3 : 10),
          ...(memberId ? { member: memberId } : {}),
          ...(entityId
            ? { entityId, entityType: entityType ?? "customer" }
            : {}),
        }),
      );

      setError("");
    } catch {
      setError("error");
    }
  }, [view, category, page, compact, memberId, entityId, entityType]);

  useEffect(() => {
    void load();
    const update = () => {
      void load();
    };

    window.addEventListener("avo-insights-changed", update);
    if (!compact) window.addEventListener("focus", update);
    return () => {
      window.removeEventListener("avo-insights-changed", update);
      window.removeEventListener("focus", update);
    };
  }, [load, compact]);

  const open = useCallback(
    async (id: string) => {
      try {
        const next = await avoInsights.get(id);
        setDetail(next);
        setHistoryPage(0);
        setEmailTemplateId(undefined);
        for (const provider of materialProvidersRef.current) {
          provider.restore(next.materialSelection?.materialReferences ?? []);
        }

        setSummaryBrief(next.materialSelection?.brief ?? "");
        setSelected(next.materialSelection?.assets ?? []);
        setBrief(next.materialSelection?.brief ?? "");
        setNotice("");
        await avoInsights.preference(id, "read");
        router.refresh();
        void load();
      } catch {
        setError("error");
      }
    },
    [load, router],
  );

  const selectedInsightId = params.get("insight");
  const actionable =
    !!detail &&
    detail.insight.status === "active" &&
    +new Date(detail.insight.expiresAt) > Date.now();

  const hasPreparedMaterial = (asset: InsightAsset) =>
    summaryBrief !== brief ||
    (detail?.preparationSummary.readyAssets.includes(asset) ?? false);

  const preparing = detail?.preparationSummary.preparing ?? false;
  const emailPreviewKey = `${previewVersion}:${emailPreviewRevision(detail?.preparations ?? [])}`;

  useEffect(() => {
    if (!detail?.insight._id) return;

    const id = detail.insight._id;
    let active = true;
    const update = () => {
      void avoInsights
        .get(id, historyPage * 25, brief)
        .then((result) => {
          if (active) {
            setDetail(result);
            setSummaryBrief(brief);
          }
        })
        .catch(() => undefined);
    };

    const initial = setTimeout(update, 250);
    window.addEventListener("avo-insights-changed", update);

    const timer = preparing ? setInterval(update, 5000) : undefined;
    return () => {
      active = false;
      clearTimeout(initial);
      if (timer) clearInterval(timer);
      window.removeEventListener("avo-insights-changed", update);
    };
  }, [detail?.insight._id, preparing, historyPage, brief]);

  useEffect(() => {
    if (!compact && selectedInsightId) void open(selectedInsightId);
  }, [selectedInsightId, open, compact]);

  const navigate = (values: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    if (!entityId) next.set("activeTab", "avo-insights");
    Object.entries(values).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key),
    );

    router.push(`${entityId ? pathname : "/dashboard"}?${next}`);
  };

  const perform = async (
    action: () => Promise<unknown>,
    message?: string,
    askToResolve = false,
  ) => {
    setBusy(true);
    setError("");
    try {
      await action();
      if (message) setNotice(message);
      router.refresh();
      await load();
      if (detail) {
        const next = await avoInsights.get(
          detail.insight._id,
          historyPage * 25,
          brief,
        );

        setDetail(next);
        setSummaryBrief(brief);
        if (askToResolve && next.insight.status === "active") {
          setResolveAfterAction(true);
        }
      }

      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : label("error"));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const changeResolution = async (resolved = true) => {
    if (!detail) return;

    const success = await perform(() =>
      avoInsights.setResolved(
        detail.insight._id,
        detail.insight.revision,
        resolved,
      ),
    );

    if (success) {
      setResolveAfterAction(false);
      toast.success(label(resolved ? "resolutionSaved" : "reopened"));
    }
  };

  const prepareMaterials = (
    assets: InsightAsset[],
    ownerBrief: string,
    rememberSelection = true,
    regenerate = false,
    override?: InsightMaterialReference,
    forceNewAsset?: InsightAsset,
  ) => {
    if (!detail) return;

    return perform(async () => {
      const planned = planInsightMaterialReferences(
        materialProviders,
        assets,
        selected,
        override,
        forceNewAsset,
      );

      if (planned.missing) {
        const provider = materialProviders.find(
          (item) =>
            item.asset === planned.missing!.asset &&
            item.provider === planned.missing!.provider,
        )!;

        await provider.startDraft(detail, ownerBrief, {
          assets,
          brief: ownerBrief,
          rememberSelection,
          regenerate,
        });

        return;
      }

      const materialReferences = planned.references;
      for (const reference of materialReferences) {
        await avoInsights.selectMaterial(
          detail.insight._id,
          detail.insight.revision,
          reference,
          ownerBrief,
          [...new Set([...selected, ...assets])],
        );
      }

      const useTemplate =
        rememberSelection &&
        !regenerate &&
        assets.includes("email") &&
        !!emailTemplateId;

      const assetsToGenerate = useTemplate
        ? assets.filter(
            (asset) =>
              asset !== "email" &&
              !materialProviders.some((provider) => provider.asset === asset),
          )
        : assets.filter(
            (asset) =>
              !materialProviders.some((provider) => provider.asset === asset),
          );

      if (useTemplate) {
        await avoInsights.useEmailTemplate(
          detail.insight._id,
          detail.insight.revision,
          emailTemplateId,
          materialReferences,
        );

        setEmailTemplateId(undefined);
        setHistoryPage(0);
      }

      if (!assetsToGenerate.length) {
        if (rememberSelection) {
          await avoInsights.saveMaterialSelection(
            detail.insight._id,
            detail.insight.revision,
            [...new Set([...selected, ...assets])],
            ownerBrief,
            materialReferences,
          );
        }

        toast.success(label("ready"));
        return;
      }

      const result = await avoInsights.prepare(
        detail.insight._id,
        detail.insight.revision,
        assetsToGenerate,
        ownerBrief,
        rememberSelection,
        regenerate,
        materialReferences,
        [...new Set([...selected, ...assets])],
      );

      if (
        result.preparations.some((item) =>
          ["queued", "preparing"].includes(item.status),
        )
      ) {
        toast.info(label("preparationQueued"), {
          description: label("preparationInBackground"),
          duration: 8000,
        });
      } else toast.success(label("ready"));
    });
  };

  resumePreparation.current = (pending, reference) => {
    void prepareMaterials(
      pending.assets,
      pending.brief,
      pending.rememberSelection,
      pending.regenerate,
      reference,
    );
  };

  const preference = async (
    item: InsightView,
    action: "dismiss" | "snooze" | "restore",
    snoozeDuration: "tomorrow" | "three-days" | "next-week" = "tomorrow",
  ) => perform(() => avoInsights.preference(item._id, action, snoozeDuration));

  const refresh = async () => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await avoInsights.refresh();
      toast.info(label("refreshing"), {
        description: label("refreshingDescription"),
        duration: 8000,
      });
    } catch {
      toast.error(label("refreshFailed"));
    } finally {
      setBusy(false);
    }
  };

  const cards = feed?.groups ?? [];
  const pageCount = Math.max(1, Math.ceil((feed?.total ?? 0) / 10));
  const currentPage = Math.min(page, pageCount);
  const dismissible = feed?.dismissible ?? 0;

  useEffect(() => {
    setPage(1);
  }, [view, category, entityId, memberId]);

  useEffect(() => {
    if (feed && page > pageCount) setPage(pageCount);
  }, [feed, page, pageCount]);

  const unread = feed?.unread ?? 0;
  if (
    compact &&
    (error || (feed && (!feed.settings.enabled || !cards.length)))
  ) {
    return null;
  }

  const insightHref = (id?: string) => {
    const query = new URLSearchParams(compact ? undefined : params.toString());
    if (!entityId) query.set("activeTab", "avo-insights");
    if (memberId) query.set("member", memberId);
    if (id) query.set("insight", id);
    else query.delete("insight");

    return `${entityId ? pathname : "/dashboard"}?${query}`;
  };

  return (
    <section className="min-w-0 space-y-4" aria-label={label("title")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {compact ? (
          <>
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              <h2 className="text-sm font-medium">{label("recommended")}</h2>
              {unread > 0 && (
                <Badge variant="secondary">
                  {unread} {label("unread")}
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href={insightHref()}>
                {label("viewAll")}
                <ArrowUpRight className="size-4" />
              </Link>
            </Button>
          </>
        ) : (
          <>
            <ResponsiveFilterBar
              className="min-w-0"
              activeCount={
                Number(view !== "active") + Number(category !== "all")
              }
              onReset={() => navigate({ avoView: "", avoCategory: "" })}
            >
              <InsightFilter
                label={label("status")}
                value={view}
                options={[
                  "active",
                  "resolved",
                  "snoozed",
                  "dismissed",
                  "all",
                ].map((value) => ({
                  value,
                  label: label(value === "all" ? "allStatuses" : value),
                }))}
                onChange={(value) => navigate({ avoView: value })}
              />
              <InsightFilter
                label={label("category")}
                value={category}
                options={[
                  { value: "all", label: label("allCategories") },
                  ...insightCategories.map((value) => ({
                    value,
                    label: label(`categories.${value}`),
                  })),
                ]}
                onChange={(value) => navigate({ avoCategory: value })}
              />
            </ResponsiveFilterBar>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={busy || !dismissible}
                onClick={() => setConfirmDismiss(true)}
                aria-label={label("dismissFiltered")}
                title={label("dismissFiltered")}
                className="max-md:w-8 max-md:px-0"
              >
                <X className="size-4" />
                <span className="max-md:hidden">
                  {label("dismissFiltered")}
                </span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy || !feed?.settings.enabled}
                onClick={() => void refresh()}
                aria-label={label("refresh")}
                title={label("refresh")}
                className="max-md:w-8 max-md:px-0"
              >
                <RefreshCw
                  className={busy ? "size-4 animate-spin" : "size-4"}
                />
                <span className="max-md:hidden">{label("refresh")}</span>
              </Button>
            </div>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error === "error" ? label("error") : error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {label(notice)}
        </p>
      )}
      {!feed && !error && (
        <AvoInsightsSkeleton compact={compact} label={label("loading")} />
      )}
      {feed && !feed.settings.enabled && (
        <TabEmptyState
          title={label("disabledTitle")}
          description={label("disabledDescription")}
          action={
            <Button size="sm" variant="outline" asChild>
              <Link href="/dashboard/settings/avo-insights">
                {label("settings")}
              </Link>
            </Button>
          }
        />
      )}
      {feed?.settings.enabled && !cards.length && (
        <TabEmptyState
          title={label(view === "resolved" ? "noResolved" : "empty")}
          description={label(
            view === "resolved" ? "noResolvedDescription" : "emptyDescription",
          )}
        />
      )}
      <div className={compact ? "grid gap-3 @4xl:grid-cols-3" : "grid gap-4"}>
        {cards.map((group) => {
          const item = group.insight;
          return (
            <InsightCard
              key={item._id}
              insight={item}
              title={
                item.detectorLabel
                  ? tAll(item.detectorLabel)
                  : label(`detectors.${item.detectorId}`)
              }
              relatedTitles={group.related.map((related) =>
                related.detectorLabel
                  ? tAll(related.detectorLabel)
                  : label(`detectors.${related.detectorId}`),
              )}
              href={insightHref(item._id)}
              compact={compact}
              busy={busy}
              view={view}
              formatFact={displayFact}
              factLabel={factLabel}
              onPreference={(action, duration) =>
                void preference(item, action, duration)
              }
            />
          );
        })}
      </div>
      {!compact && pageCount > 1 && (
        <div className="flex items-center justify-end gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            {label("previousPage")}
          </Button>
          <span className="text-sm text-muted-foreground">
            {currentPage} / {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage >= pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            {label("nextPage")}
          </Button>
        </div>
      )}
      <Dialog open={confirmDismiss} onOpenChange={setConfirmDismiss}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{label("dismissFiltered")}</DialogTitle>
            <DialogDescription>
              {label("dismissFilteredDescription")} ({dismissible})
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDismiss(false)}>
              {label("close")}
            </Button>
            <Button
              disabled={busy || !dismissible}
              onClick={() =>
                void (async () => {
                  if (
                    await perform(() =>
                      avoInsights.dismissMany({
                        view,
                        category,
                        memberId,
                        entityId,
                        entityType: entityId
                          ? (entityType ?? "customer")
                          : undefined,
                      }),
                    )
                  ) {
                    setConfirmDismiss(false);
                  }
                })()
              }
            >
              {label("dismiss")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ResponsiveDialog
        open={!!detail}
        onOpenChange={(value) => {
          if (!value) {
            setDetail(undefined);
            setResolveAfterAction(false);
            navigate({ insight: "" });
          }
        }}
      >
        <ResponsiveDialogContent
          data-avo-dock=""
          className="flex max-h-[90dvh] w-full flex-col overflow-hidden sm:max-w-6xl sm:data-[avo-docked=side]:max-w-6xl"
        >
          <ResponsiveDialogHeader className="pr-6">
            <ResponsiveDialogTitle className="font-display font-medium tracking-tight">
              {detail &&
                (detail.insight.detectorLabel
                  ? tAll(detail.insight.detectorLabel)
                  : label(`detectors.${detail.insight.detectorId}`))}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription className="text-sm">
              {detail?.insight.notifications?.dashboard?.message
                ? tAll(
                    detail.insight.notifications.dashboard.message.key,
                    detail.insight.notifications.dashboard.message
                      .args as never,
                  )
                : label("evidence")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          {detail && (
            <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain">
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error === "error" ? label("error") : error}
                </p>
              )}
              {notice && (
                <p role="status" className="text-sm text-muted-foreground">
                  {label(notice)}
                </p>
              )}
              <InsightStatusBadge
                insight={{
                  ...detail.insight,
                  materialStatus: detail.materialStatus,
                }}
                label={label}
              />
              <dl className="grid grid-cols-2 gap-3">
                {visibleInsightFacts(detail.insight.facts).map(
                  ([key, value]) => (
                    <div key={key}>
                      <dt className="text-xs text-muted-foreground">
                        {factLabel(key, value)}
                      </dt>
                      <dd className="break-words text-sm">
                        {insightFactHref(detail.insight, key) ? (
                          <Link
                            href={insightFactHref(detail.insight, key)!}
                            className="text-primary underline decoration-primary/60 underline-offset-4 hover:decoration-primary focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {displayFact(value, key)}
                          </Link>
                        ) : (
                          displayFact(value, key)
                        )}
                      </dd>
                    </div>
                  ),
                )}
              </dl>
              {["retention", "first-visit", "milestone"].includes(
                detail.insight.detectorId,
              ) && (
                <p className="text-xs text-muted-foreground">
                  {label("visitEstimate")}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {label("updated")}:{" "}
                {new Date(detail.insight.evaluatedAt).toLocaleString(locale, {
                  timeZone,
                })}
              </p>
              <div className="flex flex-wrap gap-2">
                {detail.insight.actions
                  .filter((a) => a.kind === "link")
                  .map((a) => (
                    <Button size="sm" variant="outline" asChild key={a.id}>
                      <Link href={a.href!}>
                        {a.label ? tAll(a.label) : label("review")}{" "}
                        <ArrowUpRight className="size-4" />
                      </Link>
                    </Button>
                  ))}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    openAvo({
                      context: {
                        route: "/dashboard?activeTab=avo-insights",
                        surface: "avo-insights",
                        entityId: detail.insight._id,
                        entityType: "avo-insight",
                        mode: "edit",
                        summary: { insightId: detail.insight._id },
                      },
                      prompt:
                        "Help me review this business insight and prepare a next step.",
                    })
                  }
                >
                  {label("discuss")}
                </Button>
                {actionable && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void changeResolution(true)}
                  >
                    {label("markResolved")}
                  </Button>
                )}
                {detail.insight.manualResolution &&
                  detail.insight.status === "resolved" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void changeResolution(false)}
                    >
                      {label("reopen")}
                    </Button>
                  )}
                {detail.appActions.map((action) => (
                  <Button
                    key={action.id}
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void perform(
                        () =>
                          avoInsights.execute(
                            detail.insight._id,
                            detail.insight.revision,
                            "app",
                            undefined,
                            action.id,
                          ),
                        "queued",
                        true,
                      )
                    }
                  >
                    {action.label ? tAll(action.label) : action.id}
                  </Button>
                ))}
              </div>
              {!actionable && (
                <p className="text-sm text-muted-foreground">
                  {label("savedMaterialsOnly")}
                </p>
              )}
              {actionable && !!detail.assets.length && (
                <MaterialPicker
                  detail={detail}
                  materialProviders={materialProviders}
                  selected={selected}
                  setSelected={setSelected}
                  emailTemplateId={emailTemplateId}
                  setEmailTemplateId={setEmailTemplateId}
                  busy={busy}
                  preparing={preparing}
                  brief={brief}
                  setBrief={setBrief}
                  hasPreparedMaterial={hasPreparedMaterial}
                  prepareMaterials={prepareMaterials}
                  label={label}
                />
              )}
              {preparing && (
                <p role="status" className="text-sm text-muted-foreground">
                  {label("preparationInBackground")}
                </p>
              )}
              {detail.preparations.map((prep) => (
                <PreparationReview
                  key={prep._id}
                  preparation={prep}
                  previewVersion={emailPreviewKey}
                  emailAction={detail.emailAction}
                  target={detail.insight.target}
                  materialPreferences={detail.insight.materials}
                  preparing={preparing}
                  onEmailSent={() =>
                    void perform(async () => {}, undefined, true)
                  }
                  busy={busy}
                  allowActions={actionable}
                  label={label}
                  onRegenerate={() =>
                    void prepareMaterials(
                      [prep.asset],
                      brief,
                      true,
                      true,
                      undefined,
                      materialProviders.some(
                        (provider) => provider.asset === prep.asset,
                      )
                        ? prep.asset
                        : undefined,
                    )
                  }
                  onRetry={() =>
                    void prepareMaterials(
                      [prep.asset],
                      prep.ownerBrief ?? "",
                      false,
                      true,
                    )
                  }
                  onExecute={(action) =>
                    void perform(
                      async () => {
                        try {
                          const result = await avoInsights.execute(
                            detail.insight._id,
                            detail.insight.revision,
                            action,
                            prep._id,
                          );

                          setPreviewVersion((version) => version + 1);

                          if (prep.asset === "email") {
                            if (result.preparation) {
                              const saved = result.preparation;
                              setDetail((current) =>
                                current
                                  ? {
                                      ...current,
                                      preparations: current.preparations.map(
                                        (item) =>
                                          item._id === saved._id ? saved : item,
                                      ),
                                    }
                                  : current,
                              );
                            }

                            toast.success(
                              t("platformEvents.template.created.title"),
                            );
                          }
                        } catch (error) {
                          if (prep.asset === "email") {
                            toast.error(t("common.toasts.error"), {
                              description:
                                error instanceof Error
                                  ? error.message
                                  : undefined,
                            });
                          }

                          throw error;
                        }
                      },
                      prep.asset === "email" ? undefined : "queued",
                      true,
                    )
                  }
                />
              ))}
              {(historyPage > 0 || detail.preparationsHasMore) && (
                <div className="flex justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={historyPage === 0}
                    onClick={() =>
                      setHistoryPage((page) => Math.max(0, page - 1))
                    }
                  >
                    {label("previousPage")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!detail.preparationsHasMore}
                    onClick={() => setHistoryPage((page) => page + 1)}
                  >
                    {label("nextPage")}
                  </Button>
                </div>
              )}
            </div>
          )}
        </ResponsiveDialogContent>
      </ResponsiveDialog>
      {materialProviders.map((provider) => (
        <Fragment key={provider.asset}>{provider.dialog}</Fragment>
      ))}
      <Dialog
        open={resolveAfterAction && !!detail}
        onOpenChange={setResolveAfterAction}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{label("resolvePromptTitle")}</DialogTitle>
            <DialogDescription>
              {label("resolvePromptDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setResolveAfterAction(false)}
            >
              {label("keepOpen")}
            </Button>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void changeResolution(true)}
            >
              {busy && <LoaderCircle className="size-4 animate-spin" />}
              {label("markResolved")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
