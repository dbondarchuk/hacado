"use client";

import { useFormatter, useI18n } from "@hacado/i18n/client";
import { fontsNames, fontsOptions } from "@hacado/types/configuration/styling";
import { Combobox, type IComboboxItem } from "@hacado/ui/combobox";
import { getWebfontPreviewFilename } from "@hacado/utils/fonts";
import React, { useCallback, useMemo } from "react";

export function FontPreviewThumb({ family }: { family: string }) {
  const [failed, setFailed] = React.useState(false);

  if (failed) {
    return (
      <span
        className="inline-block h-8 w-[168px] max-w-[min(168px,100%)] shrink-0 rounded border border-muted-foreground/25 bg-muted/25"
        aria-hidden
      />
    );
  }

  return (
    <img
      src={`/fonts/preview/${getWebfontPreviewFilename(family)}`}
      alt=""
      width={168}
      height={32}
      className="h-8 max-w-[168px] shrink-0 rounded border border-border/50 bg-zinc-50 object-contain object-left dark:bg-zinc-950"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function FontDetailLabel({ font }: { font: string }) {
  const t = useI18n("admin");
  const formatter = useFormatter();
  const meta = fontsOptions[font];

  if (!meta) {
    return (
      <span className="flex min-w-0 items-center gap-2 py-0.5">
        <FontPreviewThumb family={font} />
        <span className="truncate text-base">{font}</span>
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span className="flex min-w-0 items-center gap-2 py-0.5">
        <FontPreviewThumb family={font} />
        <span className="truncate text-base">{font}</span>
      </span>
      <span className="text-sm text-muted-foreground">
        {t("appearance.styling.form.fonts.variants.label", {
          variants: formatter.list(
            meta.variants.map((variant) =>
              t.has(`appearance.styling.form.fonts.variants.${variant}` as any)
                ? t(`appearance.styling.form.fonts.variants.${variant}` as any)
                : variant,
            ),
          ),
        })}
      </span>
      <span className="text-sm text-muted-foreground">
        {t("appearance.styling.form.fonts.subsets.label", {
          subsets: formatter.list(
            meta.subsets.map((subset) =>
              t.has(`appearance.styling.form.fonts.subsets.${subset}` as any)
                ? t(`appearance.styling.form.fonts.subsets.${subset}` as any)
                : subset,
            ),
          ),
        })}
      </span>
      <span className="text-sm text-muted-foreground">
        {t("appearance.styling.form.fonts.category.label", {
          category: t.has(
            `appearance.styling.form.fonts.category.${meta.category}` as any,
          )
            ? t(
                `appearance.styling.form.fonts.category.${meta.category}` as any,
              )
            : meta.category,
        })}
      </span>
      <a
        className="text-base text-muted-foreground underline"
        target="_blank"
        rel="noreferrer"
        href={`https://fonts.google.com/specimen/${font.replace(" ", "+")}`}
      >
        {t("appearance.styling.form.fonts.seeOnGoogleFonts")}
      </a>
    </div>
  );
}

function FontCompactLabel({ font }: { font: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2 py-0.5">
      <FontPreviewThumb family={font} />
      <span className="truncate text-base">{font}</span>
    </span>
  );
}

function toItem(font: string, detail: "full" | "compact"): IComboboxItem {
  return {
    value: font,
    shortLabel: font,
    label:
      detail === "full" ? (
        <FontDetailLabel font={font} />
      ) : (
        <FontCompactLabel font={font} />
      ),
  };
}

export type FontLibraryComboboxProps = {
  value?: string | null;
  onValueChange: (value: string | undefined) => void;
  allowClear?: boolean;
  disabled?: boolean;
  className?: string;
  searchLabel?: string;
  size?: "xs" | "sm" | "default" | "lg";
  /** `full` matches brand settings; `compact` is thumb + name. */
  detail?: "full" | "compact";
  /** Sort the current value to the top of the list (install wizard). */
  prioritizeSelected?: boolean;
  popoverStyle?: React.CSSProperties;
};

export function FontLibraryCombobox({
  value,
  onValueChange,
  allowClear,
  disabled,
  className,
  searchLabel,
  size,
  detail = "full",
  prioritizeSelected = false,
  popoverStyle,
}: FontLibraryComboboxProps) {
  const t = useI18n("admin");

  const orderedNames = useMemo(() => {
    if (!prioritizeSelected || !value) return fontsNames;

    return [...fontsNames].sort((a, b) =>
      a === value ? -1 : b === value ? 1 : a.localeCompare(b),
    );
  }, [prioritizeSelected, value]);

  const values = useMemo(
    () => orderedNames.map((font) => toItem(font, detail)),
    [orderedNames, detail],
  );

  const customSearch = useCallback(
    (search: string) => {
      const lower = search.toLocaleLowerCase();
      return orderedNames
        .filter((font) => font.toLocaleLowerCase().includes(lower))
        .map((font) => toItem(font, detail));
    },
    [orderedNames, detail],
  );

  const shared = {
    values,
    value: value ?? undefined,
    disabled,
    className,
    size,
    searchLabel: searchLabel ?? t("appearance.styling.form.selectFont"),
    customSearch,
    popoverStyle,
  };

  if (allowClear) {
    return (
      <Combobox
        {...shared}
        allowClear
        onItemSelect={(next) => onValueChange(next || undefined)}
      />
    );
  }

  return <Combobox {...shared} onItemSelect={(next) => onValueChange(next)} />;
}
