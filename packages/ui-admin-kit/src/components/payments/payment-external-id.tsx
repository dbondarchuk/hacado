"use client";

import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Check, Copy } from "lucide-react";
import type { MouseEvent } from "react";
import { useEffect, useState } from "react";

export function PaymentExternalId({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const t = useI18n("admin");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;

    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const onCopy = async (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard can fail in restricted contexts; keep the copy icon.
    }
  };

  return (
    <code
      className={cn(
        "inline-flex min-w-0 max-w-full items-center gap-0.5 border border-border bg-muted font-mono text-sm px-2 py-0.5 rounded-lg",
        className,
      )}
    >
      <span className="min-w-0 truncate select-all">{value}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-5 shrink-0"
        onClick={onCopy}
        aria-label={
          copied
            ? t("payment.card.transactionIdCopied")
            : t("payment.card.copyTransactionId")
        }
      >
        {copied ? (
          <Check className="size-2.5" />
        ) : (
          <Copy className="size-2.5" />
        )}
      </Button>
    </code>
  );
}
