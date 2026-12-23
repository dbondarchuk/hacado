"use client";

import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Check, ChevronDown, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { codeLanguages, normalizeCodeLanguage } from "../lib/code-languages";

async function copyText(text: string, document: Document): Promise<boolean> {
  try {
    const clipboard = document.defaultView?.navigator.clipboard;
    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to the document's clipboard command when the API is unavailable.
  }

  const selection = document.getSelection();
  const range = selection?.rangeCount
    ? selection.getRangeAt(0).cloneRange()
    : null;

  const active = document.activeElement as HTMLElement | null;
  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  Object.assign(input.style, {
    position: "fixed",
    left: "-9999px",
    opacity: "0",
  });

  document.body.appendChild(input);
  input.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    input.remove();
    if (active?.isConnected) active.focus({ preventScroll: true });
    if (
      range &&
      range.startContainer.isConnected &&
      range.endContainer.isConnected
    ) {
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }

  return copied;
}

export function CodeBlockActions({
  language,
  text,
  getText,
  languageOpen,
  onLanguageOpenChange,
  onLanguageChange,
  popupId,
}: {
  language?: string;
  text?: string;
  getText?: () => string;
  languageOpen?: boolean;
  onLanguageOpenChange?: (open: boolean) => void;
  onLanguageChange?: (language: string) => void;
  popupId?: string;
}) {
  const t = useI18n("ui");
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const normalized = normalizeCodeLanguage(language);
  const label = !normalized
    ? t("codeBlock.languages.plain")
    : codeLanguages.includes(normalized as (typeof codeLanguages)[number])
      ? t(
          `codeBlock.languages.${normalized}` as `codeBlock.languages.${(typeof codeLanguages)[number]}`,
        )
      : language;

  const actionLabel =
    status === "copied"
      ? t("codeBlock.copied")
      : status === "failed"
        ? t("codeBlock.copyFailed")
        : t("codeBlock.copy");

  return (
    <span
      data-rte-code-actions="true"
      style={{
        position: "absolute",
        top: "0.35rem",
        right: "0.5rem",
        display: "inline-flex",
        alignItems: "center",
        gap: "0.25rem",
        maxWidth: "calc(100% - 1rem)",
        zIndex: 2,
        userSelect: "none",
        pointerEvents: "auto",
        whiteSpace: "nowrap",
        fontFamily: "inherit",
        fontSize: "0.75rem",
        lineHeight: 1,
        color: "inherit",
      }}
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {onLanguageChange ? (
        <DropdownMenu
          modal={false}
          open={languageOpen}
          onOpenChange={onLanguageOpenChange}
        >
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="none"
              aria-label={t("codeBlock.language")}
              title={t("codeBlock.language")}
              className="focus-visible:ring-0 focus-visible:ring-offset-0"
              style={{
                height: "1.75rem",
                padding: "0 0.25rem",
                color: "inherit",
                fontSize: "0.75rem",
                minWidth: 0,
                outline: "none",
              }}
            >
              <span
                style={{
                  maxWidth: "8rem",
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {label}
              </span>
              <ChevronDown size={12} aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            data-rte-popup={popupId}
            style={{
              maxHeight: "min(18rem, 70vh)",
              maxWidth: "calc(100vw - 16px)",
              overflowY: "auto",
            }}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            {(["", ...codeLanguages] as const).map((item) => (
              <DropdownMenuCheckboxItem
                key={item}
                checked={normalized === item}
                onSelect={(event) => {
                  event.preventDefault();
                  onLanguageChange(item);
                  onLanguageOpenChange?.(false);
                }}
              >
                {t(
                  `codeBlock.languages.${item || "plain"}` as `codeBlock.languages.${(typeof codeLanguages)[number] | "plain"}`,
                )}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span
          style={{
            maxWidth: "10rem",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {label}
        </span>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={actionLabel}
        title={actionLabel}
        className="focus-visible:ring-0 focus-visible:ring-offset-0"
        style={{
          width: "1.75rem",
          height: "1.75rem",
          flexShrink: 0,
          color: "inherit",
          outline: "none",
        }}
        onClick={async (event) => {
          event.stopPropagation();
          const document = event.currentTarget.ownerDocument;
          const success = await copyText(getText?.() ?? text ?? "", document);
          setStatus(success ? "copied" : "failed");
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setStatus("idle"), 2000);
        }}
      >
        {status === "copied" ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
      </Button>
      <span
        role="status"
        aria-live="polite"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        {status === "idle" ? "" : actionLabel}
      </span>
    </span>
  );
}
