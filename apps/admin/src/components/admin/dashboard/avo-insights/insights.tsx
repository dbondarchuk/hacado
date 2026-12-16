"use client";
import { openAvo } from "@/components/admin/avo/open-avo";
import { avoInsights } from "@hacado/api-sdk/admin/avo-insights";
import { AppInsightMaterialViews } from "@hacado/app-store/insight-materials";
import { useI18n, useLocale } from "@hacado/i18n/client";
import type {
  InsightAsset,
  InsightEmailAction,
  InsightEmailDraft,
  InsightFact,
  InsightPreparation,
  InsightView,
} from "@hacado/types/avo-insights";
import {
  insightCategories,
  isInsightPreparationRunning,
  visibleInsightFacts,
} from "@hacado/types/avo-insights";
import { SendCommunicationDialog } from "@hacado/ui-admin-kit/communications";
import { TabEmptyState } from "@hacado/ui-admin-kit/page";
import { SwitchCard } from "@hacado/ui-admin/switch-card";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Markdown } from "@hacado/ui/markdown";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@hacado/ui/responsive-dialog";
import { toast } from "@hacado/ui/sonner";
import { Textarea } from "@hacado/ui/textarea";
import {
  ArrowUpRight,
  ChevronDown,
  Clock,
  LoaderCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { InsightEmailPreview } from "./email-preview";
import { InsightPagePreview } from "./page-preview";
import { AvoInsightsSkeleton } from "./skeleton";
import { InsightStatusBadge } from "./status-badge";

type Feed = Awaited<ReturnType<typeof avoInsights.list>>;
type Detail = Awaited<ReturnType<typeof avoInsights.get>>;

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
  const displayFact = (fact: InsightFact) => {
    const { value, format } = fact;
    if (format === "currency" && typeof value === "number")
      return currencyFormat(value);

    if (format === "percent" && typeof value === "number")
      return new Intl.NumberFormat(locale, {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(value / 100);

    if (format === "number" && typeof value === "number")
      return new Intl.NumberFormat(locale).format(value);

    if (format === "date" || format === "datetime") {
      const date = new Date(value);
      if (!Number.isNaN(+date))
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

    return String(value);
  };

  const label = (key: string) => t(`avoInsights.${key}` as never) as string;
  const factLabel = (key: string, fact: InsightFact) => {
    if (fact.label)
      return tAll.has(fact.label as never)
        ? tAll(fact.label as never)
        : fact.label;

    return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ");
  };

  const params = useSearchParams();
  const router = useRouter();
  const [feed, setFeed] = useState<Feed>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const view = compact ? "active" : (params.get("avoView") ?? "active");
  const category =
    initialCategory ?? (compact ? "all" : (params.get("avoCategory") ?? "all"));

  const [detail, setDetail] = useState<Detail>();
  const [selected, setSelected] = useState<InsightAsset[]>([]);
  const [brief, setBrief] = useState("");
  const [notice, setNotice] = useState("");
  const [resolveAfterAction, setResolveAfterAction] = useState(false);
  const load = useCallback(async () => {
    try {
      setFeed(
        await avoInsights.list({
          view,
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
  }, [view, memberId, entityId, entityType]);

  useEffect(() => {
    void load();
    const interval = setInterval(() => {
      void load();
    }, 30_000);

    const update = () => {
      void load();
    };

    window.addEventListener("avo-insights-changed", update);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(interval);
      window.removeEventListener("avo-insights-changed", update);
      window.removeEventListener("focus", update);
    };
  }, [load]);

  const open = useCallback(
    async (id: string) => {
      try {
        const next = await avoInsights.get(id);
        setDetail(next);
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
    detail?.preparations.some(
      (p) =>
        p.asset === asset &&
        p.revision === detail.insight.revision &&
        p.status === "ready" &&
        (p.ownerBrief ?? p.brief) === brief,
    ) ?? false;

  const preparing =
    detail?.preparations.some((item) => isInsightPreparationRunning(item)) ??
    false;

  useEffect(() => {
    if (!detail?.insight._id) return;

    const id = detail.insight._id;
    let active = true;
    const update = () => {
      void avoInsights
        .get(id)
        .then((result) => {
          if (active) setDetail(result);
        })
        .catch(() => undefined);
    };

    window.addEventListener("avo-insights-changed", update);

    const timer = preparing ? setInterval(update, 5000) : undefined;
    return () => {
      active = false;
      if (timer) clearInterval(timer);
      window.removeEventListener("avo-insights-changed", update);
    };
  }, [detail?.insight._id, preparing]);

  useEffect(() => {
    if (!compact && selectedInsightId) void open(selectedInsightId);
  }, [selectedInsightId, open, compact]);

  const navigate = (values: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    next.set("activeTab", "avo-insights");
    Object.entries(values).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key),
    );

    router.push(`/dashboard?${next}`);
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
        const next = await avoInsights.get(detail.insight._id);
        setDetail(next);
        if (askToResolve && next.insight.status === "active")
          setResolveAfterAction(true);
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
  ) => {
    if (!detail) return;

    return perform(async () => {
      const result = await avoInsights.prepare(
        detail.insight._id,
        detail.insight.revision,
        assets,
        ownerBrief,
        rememberSelection,
        regenerate,
      );

      if (
        result.preparations.some((item) =>
          ["queued", "preparing"].includes(item.status),
        )
      )
        toast.info(label("preparationQueued"), {
          description: label("preparationInBackground"),
          duration: 8000,
        });
      else toast.success(label("ready"));
    });
  };

  const preference = async (
    item: InsightView,
    action: "dismiss" | "snooze" | "restore",
  ) => perform(() => avoInsights.preference(item._id, action));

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

  const filtered = (feed?.items ?? []).filter(
    (i) => category === "all" || i.category === category,
  );

  const groups = new Map<string, InsightView[]>();
  for (const item of filtered) {
    const key = `${item.status}:${item.groupKey ?? item._id}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  const cards = [...groups.values()];
  const unread = (feed?.items ?? []).filter((i) => i.unread).length;
  if (compact && (error || (feed && (!feed.settings.enabled || !cards.length))))
    return null;

  const insightHref = (id?: string) =>
    `/dashboard?${new URLSearchParams({ activeTab: "avo-insights", ...(memberId ? { member: memberId } : {}), ...(id ? { insight: id } : {}) })}`;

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
            <div className="flex flex-wrap items-center gap-2">
              <InsightFilter
                label={label("status")}
                value={view}
                options={[
                  "active",
                  "resolved",
                  "snoozed",
                  "dismissed",
                  "all",
                ].map((value) => ({ value, label: label(value) }))}
                onChange={(value) => navigate({ avoView: value })}
              />
              <InsightFilter
                label={label("category")}
                value={category}
                options={[
                  { value: "all", label: label("all") },
                  ...insightCategories.map((value) => ({
                    value,
                    label: label(`categories.${value}`),
                  })),
                ]}
                onChange={(value) => navigate({ avoCategory: value })}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={busy || !feed?.settings.enabled}
              onClick={() => void refresh()}
            >
              <RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} />
              {label("refresh")}
            </Button>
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
      <div
        className={
          compact
            ? "grid gap-3 @4xl:grid-cols-3"
            : "grid gap-4 @4xl:grid-cols-2"
        }
      >
        {(compact ? cards.slice(0, 3) : cards).map((group) => {
          const item = group[0]!;
          return (
            <article
              key={item._id}
              className="flex min-w-0 flex-col rounded-2xl border border-border/70 bg-card p-5 sm:p-6"
            >
              <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary">
                  {label(`categories.${item.category}`)}
                </Badge>
                <div className="flex items-center gap-2">
                  <InsightStatusBadge insight={item} label={label} />
                  {/* {item.unread && (
                    <span
                      className="size-2 rounded-full bg-primary"
                      aria-label={label("unread")}
                    />
                  )} */}
                </div>
              </div>
              <h3 className="font-display text-lg font-medium tracking-tight">
                {item.detectorLabel
                  ? tAll(item.detectorLabel)
                  : label(`detectors.${item.detectorId}`)}
              </h3>
              {group.slice(1).map((related) => (
                <p
                  key={related._id}
                  className="mt-1 text-sm text-muted-foreground"
                >
                  {related.detectorLabel
                    ? tAll(related.detectorLabel)
                    : label(`detectors.${related.detectorId}`)}
                </p>
              ))}
              <dl className="my-4 grid grid-cols-2 gap-2 text-sm">
                {visibleInsightFacts(item.facts)
                  .slice(0, compact ? 4 : undefined)
                  .map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-xs text-muted-foreground">
                        {factLabel(key, value)}
                      </dt>
                      <dd className="break-words">{displayFact(value)}</dd>
                    </div>
                  ))}
              </dl>
              {item.stale && (
                <p className="mb-2 text-xs text-amber-700">{label("stale")}</p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-2">
                {compact ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={insightHref(item._id)}>{label("review")}</Link>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate({ insight: item._id })}
                  >
                    {label("review")}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void preference(
                      item,
                      view === "active" ? "snooze" : "restore",
                    )
                  }
                >
                  <Clock className="size-3" />
                  {label(view === "active" ? "snooze" : "restore")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void preference(item, "dismiss")}
                >
                  {label("dismiss")}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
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
              {label("evidence")}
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
                        {displayFact(value)}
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
                        {label("review")} <ArrowUpRight className="size-4" />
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
                <div className="space-y-3 rounded-xl border p-4">
                  <h3 className="font-medium">{label("materials")}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {detail.assets.map((asset) => (
                      <SwitchCard
                        key={asset}
                        label={tAll(
                          detail.materials.find(
                            (material) => material.asset === asset,
                          )?.label ?? asset,
                        )}
                        checked={
                          selected.includes(asset) || hasPreparedMaterial(asset)
                        }
                        disabled={
                          busy || preparing || hasPreparedMaterial(asset)
                        }
                        onCheckedChange={(checked) =>
                          setSelected((prev) =>
                            checked
                              ? [...new Set([...prev, asset])]
                              : prev.filter((a) => a !== asset),
                          )
                        }
                      />
                    ))}
                  </div>
                  <label className="block text-sm" htmlFor="avo-campaign-brief">
                    {label("brief")}
                  </label>
                  <Textarea
                    id="avo-campaign-brief"
                    disabled={busy || preparing}
                    value={brief}
                    maxLength={2000}
                    onChange={(e) => setBrief(e.target.value)}
                    placeholder={label("briefHint")}
                  />
                  <p className="text-xs text-muted-foreground">
                    {label("draftNote")} {label("preserveMaterials")}
                  </p>
                  <Button
                    size="sm"
                    disabled={
                      busy ||
                      preparing ||
                      !selected.some((asset) => !hasPreparedMaterial(asset))
                    }
                    onClick={() => void prepareMaterials(selected, brief)}
                  >
                    {busy || preparing ? (
                      <LoaderCircle className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    {label(busy || preparing ? "preparing" : "prepareSelected")}
                  </Button>
                </div>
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
                  emailAction={detail.emailAction}
                  preparing={preparing}
                  onEmailSent={() =>
                    void perform(async () => {}, undefined, true)
                  }
                  busy={busy}
                  allowActions={actionable}
                  label={label}
                  onRegenerate={() =>
                    void prepareMaterials([prep.asset], brief, false, true)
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
                      () =>
                        avoInsights.execute(
                          detail.insight._id,
                          detail.insight.revision,
                          action,
                          prep._id,
                        ),
                      "queued",
                      true,
                    )
                  }
                />
              ))}
            </div>
          )}
        </ResponsiveDialogContent>
      </ResponsiveDialog>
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

function PreparationReview({
  preparation: p,
  emailAction,
  preparing,
  onEmailSent,
  busy,
  allowActions,
  label,
  onExecute,
  onRetry,
  onRegenerate,
}: {
  preparation: InsightPreparation;
  emailAction: InsightEmailAction;
  preparing: boolean;
  onEmailSent: () => void;
  busy: boolean;
  allowActions: boolean;
  label: (key: string) => string;
  onExecute: (action: "save") => void;
  onRetry: () => void;
  onRegenerate: () => void;
}) {
  const tAll = useI18n();
  const [emailDraft, setEmailDraft] = useState<InsightEmailDraft>();
  const [openingEmail, setOpeningEmail] = useState(false);
  const locale = useLocale();
  const timeZone = useTimeZone();
  const customerEmail =
    p.asset === "email" && emailAction === "customer-message";

  const openEmail = async () => {
    setOpeningEmail(true);
    try {
      setEmailDraft(await avoInsights.emailDraft(p._id));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : label("error"));
    } finally {
      setOpeningEmail(false);
    }
  };

  const data = p.result?.data ?? {};
  const appPresentation =
    p.result?.presentation?.kind === "app" ? p.result.presentation : undefined;

  const AppMaterial = appPresentation
    ? AppInsightMaterialViews[appPresentation.appName]
    : undefined;

  return (
    <article className="space-y-3 rounded-xl border p-4">
      <p className="text-xs text-muted-foreground">
        <time dateTime={new Date(p.createdAt).toISOString()}>
          {new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
            timeStyle: "medium",
            timeZone,
          }).format(new Date(p.createdAt))}
        </time>
      </p>
      <div className="flex items-center gap-2 justify-between">
        <h3 className="font-medium">
          {p.material ? tAll(p.material.label) : label(`assets.${p.asset}`)}{" "}
        </h3>
        <Badge
          size="xs"
          className="px-2 py-1"
          variant={
            p.status === "ready"
              ? "success"
              : p.status === "failed"
                ? "error"
                : p.status === "preparing"
                  ? "warning"
                  : "secondary"
          }
          aria-live="polite"
        >
          {p.status === "preparing" && (
            <LoaderCircle className="size-3 animate-spin" />
          )}
          {label(
            p.status === "ready"
              ? "ready"
              : p.status === "failed"
                ? "failed"
                : p.status === "queued"
                  ? "preparationQueued"
                  : "preparing",
          )}
        </Badge>
      </div>
      {p.error && (
        <p role="alert" className="text-sm text-destructive">
          {p.error}
        </p>
      )}
      {(p.status === "failed" ||
        (["queued", "preparing"].includes(p.status) &&
          !isInsightPreparationRunning(p))) && (
        <Button
          size="sm"
          disabled={busy || preparing || !allowActions}
          variant="outline"
          onClick={onRetry}
        >
          {label("retry")}
        </Button>
      )}
      {p.status === "ready" && AppMaterial && (
        <AppMaterial
          preparation={p}
          busy={busy}
          allowActions={allowActions}
          onSave={() => onExecute("save")}
        />
      )}
      {p.status === "ready" && (
        <>
          {(p.asset === "page" || p.asset === "banner") && (
            <InsightPagePreview
              document={data.content}
              title={label("preview")}
            />
          )}
          {p.asset === "email" && <InsightEmailPreview preparationId={p._id} />}
          {/* The same authenticated endpoint renders a private design; no public asset is created. */}
          {p.result?.presentation?.kind === "image" && (
            <Image
              className="w-full rounded-lg border"
              width={800}
              height={500}
              unoptimized
              style={{ height: "auto" }}
              alt={p.material ? tAll(p.material.label) : label("preview")}
              src={`/api/avo/insights/preview?id=${encodeURIComponent(p._id)}`}
            />
          )}
          {p.result?.presentation?.kind === "markdown" && (
            <div className="max-h-[32rem] space-y-4 overflow-auto">
              <h4 className="font-display text-xl font-medium">
                {p.result.presentation.title}
              </h4>
              <Markdown
                markdown={p.result.presentation.markdown}
                prose="simple"
              />
            </div>
          )}
          {p.asset === "social" && (
            <div className="whitespace-pre-wrap text-sm">
              {String(data.text ?? "")}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy || preparing || !allowActions}
              onClick={onRegenerate}
            >
              {label("regenerate")}
            </Button>
            {!customerEmail &&
              !appPresentation &&
              (p.result?.editHref ? (
                <Button size="sm" variant="outline" asChild>
                  <Link href={p.result.editHref}>{label("openEditor")}</Link>
                </Button>
              ) : (
                p.asset !== "social" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !allowActions}
                    onClick={() => onExecute("save")}
                  >
                    {label(p.asset === "email" ? "createTemplate" : "save")}
                  </Button>
                )
              ))}
            {p.asset === "social" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void navigator.clipboard.writeText(String(data.text ?? ""))
                }
              >
                {label("copy")}
              </Button>
            )}
            {customerEmail && (
              <Button
                size="sm"
                disabled={busy || !allowActions || openingEmail}
                onClick={() => void openEmail()}
              >
                {openingEmail && (
                  <LoaderCircle className="size-4 animate-spin" />
                )}
                {label("editAndSend")}
              </Button>
            )}
            {emailDraft && (
              <SendCommunicationDialog
                {...emailDraft.target}
                initialMessage={emailDraft.message}
                onSend={async (message) => {
                  if (message.channel !== "email")
                    throw new Error("Only email is available for this insight");

                  return avoInsights.sendEmail(
                    emailDraft.preparationId,
                    emailDraft.revision,
                    message,
                  );
                }}
                open
                onOpenChange={(open) => {
                  if (!open) setEmailDraft(undefined);
                }}
                onSuccess={onEmailSent}
              />
            )}
          </div>
        </>
      )}
    </article>
  );
}

function InsightFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label={label}>
          {options.find((option) => option.value === value)?.label ?? label}
          <ChevronDown className="size-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
