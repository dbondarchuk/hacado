"use client";

import { useI18n } from "@hacado/i18n/client";
import { Check, Copy } from "lucide-react";
import React from "react";
import { Button, type ButtonProps } from "./button";

export type CopyButtonProps = Omit<
  ButtonProps,
  "children" | "onClick" | "type" | "asChild"
> & {
  value: string;
  copyLabel?: string;
  copiedLabel?: string;
  errorLabel?: string;
};

export function CopyButton({
  value,
  copyLabel,
  copiedLabel,
  errorLabel,
  variant = "ghost",
  size = "icon",
  ...props
}: CopyButtonProps) {
  const t = useI18n("ui");
  const [status, setStatus] = React.useState<"idle" | "copied" | "error">(
    "idle",
  );

  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const request = React.useRef(0);

  React.useEffect(() => {
    setStatus("idle");
    return () => {
      request.current++;
      clearTimeout(timer.current);
    };
  }, [value]);

  const copy = async () => {
    const current = ++request.current;
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      if (current !== request.current) return;

      setStatus("copied");
    } catch {
      if (current !== request.current) return;

      setStatus("error");
    }

    timer.current = setTimeout(() => setStatus("idle"), 2000);
  };

  const label =
    status === "copied"
      ? (copiedLabel ?? t("copyButton.copied"))
      : status === "error"
        ? (errorLabel ?? t("copyButton.failed"))
        : (copyLabel ?? t("copyButton.copy"));

  return (
    <>
      <Button
        {...props}
        type="button"
        variant={variant}
        size={size}
        onClick={() => void copy()}
        aria-label={label}
        title={label}
      >
        {status === "copied" ? (
          <Check aria-hidden="true" />
        ) : (
          <Copy aria-hidden="true" />
        )}
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {status === "idle" ? "" : label}
      </span>
    </>
  );
}
