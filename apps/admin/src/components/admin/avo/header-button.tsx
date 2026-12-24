"use client";

import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Sparkles } from "lucide-react";
import { useAvo } from "./context";
import { useAvoStore } from "./store";

export function AvoHeaderButton() {
  const t = useI18n("admin");
  const { open, toggle } = useAvo();
  const unseenCount = useAvoStore((state) => state.unseenCount);

  return (
    <Button
      type="button"
      size="sm"
      variant={open ? "secondary" : "outline"}
      className={cn(
        "relative inline-flex items-center gap-1.5 rounded-full border-border/70",
        open
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
      onClick={toggle}
      aria-label={
        unseenCount > 0
          ? `${t("avo.open")} — ${t("avo.unseenUpdates")}`
          : t("avo.open")
      }
      aria-pressed={open}
    >
      <Sparkles strokeWidth={1.5} className="size-4 shrink-0" />
      {unseenCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-primary"
        />
      )}
      <span className="hidden @3xl/admin-header:inline text-sm leading-none">
        {t("avo.open")}
      </span>
    </Button>
  );
}
