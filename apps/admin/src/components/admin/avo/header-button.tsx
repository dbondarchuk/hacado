"use client";

import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Sparkles } from "lucide-react";
import { useAvo } from "./context";

export function AvoHeaderButton() {
  const t = useI18n("admin");
  const { open, toggle } = useAvo();

  return (
    <Button
      type="button"
      size="sm"
      variant={open ? "secondary" : "outline"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border-border/70",
        open
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
      onClick={toggle}
      aria-label={t("avo.open")}
      aria-pressed={open}
    >
      <Sparkles strokeWidth={1.5} className="size-4 shrink-0" />
      <span className="hidden @[768px]/admin-header:inline text-sm leading-none">
        {t("avo.open")}
      </span>
    </Button>
  );
}
