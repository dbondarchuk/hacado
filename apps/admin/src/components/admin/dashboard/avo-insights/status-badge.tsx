"use client";

import type { InsightView } from "@hacado/types/avo-insights";
import { Badge, type BadgeProps } from "@hacado/ui/badge";
import { LoaderCircle } from "lucide-react";

type Phase = InsightView["status"] | "new" | "preparing" | "failed" | "ready";

const statusPresentation = {
  active: {
    label: "active",
    variant: "outline",
    dotClassName: "bg-emerald-600",
  },
  new: { label: "new", variant: "default", dotClassName: "bg-primary" },
  preparing: {
    label: "preparing",
    variant: "warning",
    dotClassName: "bg-amber-500",
  },
  ready: { label: "ready", variant: "success", dotClassName: "bg-emerald-600" },
  failed: { label: "failed", variant: "error", dotClassName: "bg-destructive" },
  resolved: {
    label: "resolved",
    variant: "success",
    dotClassName: "bg-emerald-600",
  },
  expired: {
    label: "expired",
    variant: "outline",
    dotClassName: "bg-muted-foreground",
  },
  invalidated: {
    label: "unavailable",
    variant: "error",
    dotClassName: "bg-destructive",
  },
} satisfies Record<
  Phase,
  { label: string; variant: BadgeProps["variant"]; dotClassName: string }
>;

const materialPhase = {
  queued: "preparing",
  preparing: "preparing",
  failed: "failed",
  ready: "ready",
} as const satisfies Record<NonNullable<InsightView["materialStatus"]>, Phase>;

export function InsightStatusBadge({
  insight,
  label,
  appearance = "badge",
}: {
  insight: Pick<InsightView, "status"> &
    Partial<Pick<InsightView, "unread" | "materialStatus">>;
  label: (key: string) => string;
  appearance?: "badge" | "dot";
}) {
  let phase: Phase = insight.status;
  if (insight.status === "active") {
    phase = insight.unread ? "new" : "active";
    if (insight.materialStatus) phase = materialPhase[insight.materialStatus];
  }

  const presentation = statusPresentation[phase];
  if (appearance === "dot") {
    return (
      <span
        className="inline-flex items-center gap-2 text-sm text-muted-foreground"
        aria-live="polite"
      >
        {phase === "preparing" ? (
          <LoaderCircle className="size-3.5 animate-spin text-amber-600" />
        ) : (
          <span
            className={`size-2 shrink-0 rounded-full ${presentation.dotClassName}`}
            aria-hidden
          />
        )}
        {label(presentation.label)}
      </span>
    );
  }

  return (
    <Badge
      variant={presentation.variant}
      size="xs"
      className="px-2 py-1"
      aria-live="polite"
    >
      {phase === "preparing" && <LoaderCircle className="animate-spin" />}
      {label(presentation.label)}
    </Badge>
  );
}
