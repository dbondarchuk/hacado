"use client";

import type { InsightView } from "@hacado/types/avo-insights";
import { Badge, type BadgeProps } from "@hacado/ui/badge";
import { LoaderCircle } from "lucide-react";

type Phase = InsightView["status"] | "new" | "preparing" | "failed" | "ready";

const statusPresentation = {
  active: { label: "active", variant: "outline" },
  new: { label: "new", variant: "default" },
  preparing: { label: "preparing", variant: "warning" },
  ready: { label: "ready", variant: "success" },
  failed: { label: "failed", variant: "error" },
  resolved: { label: "resolved", variant: "success" },
  expired: { label: "expired", variant: "outline" },
  invalidated: { label: "unavailable", variant: "error" },
} satisfies Record<Phase, { label: string; variant: BadgeProps["variant"] }>;

const materialPhase = {
  queued: "preparing",
  preparing: "preparing",
  failed: "failed",
  ready: "ready",
} as const satisfies Record<NonNullable<InsightView["materialStatus"]>, Phase>;

export function InsightStatusBadge({
  insight,
  label,
}: {
  insight: Pick<InsightView, "status"> &
    Partial<Pick<InsightView, "unread" | "materialStatus">>;
  label: (key: string) => string;
}) {
  let phase: Phase = insight.status;
  if (insight.status === "active") {
    phase = insight.unread ? "new" : "active";
    if (insight.materialStatus) phase = materialPhase[insight.materialStatus];
  }

  const presentation = statusPresentation[phase];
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
