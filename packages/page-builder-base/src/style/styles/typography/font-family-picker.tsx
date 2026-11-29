"use client";

import { usePortalContext } from "@hacado/builder/portal";
import { AllKeys, useI18n } from "@hacado/i18n/client";
import { FontLibraryCombobox } from "@hacado/ui-admin/font-library-combobox";
import { Combobox } from "@hacado/ui/combobox";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { ensureFontsLoaded } from "../../../helpers/ensure-fonts-loaded";
import {
  CUSTOM_FONT_FAMILY_UI_VALUE,
  FONT_FAMILIES_LIST,
  isCatalogFontFamily,
  resolveFontFamilyCss,
} from "../../../style-inputs/helpers/font-family";

type FontFamilyPickerProps = {
  value?: string | null;
  onChange: (value: string) => void;
  size?: "xs" | "sm" | "default" | "lg";
  className?: string;
};

export function FontFamilyPicker({
  value,
  onChange,
  size = "sm",
  className = "w-full",
}: FontFamilyPickerProps) {
  const t = useI18n();
  const portal = usePortalContext();
  const isCustom = !!value && isCatalogFontFamily(value);
  // Library only while choosing; hide after a family is selected so the
  // closed combobox alone shows the font name (not Custom + name twice).
  const [pickingCustom, setPickingCustom] = useState(false);

  const selectValue = isCustom ? value! : (value ?? "");

  const customLabel = t("builder.pageBuilder.styles.fontFamily.custom");

  const tokenValues = useMemo(() => {
    const tokens: {
      value: string;
      label: ReactNode;
      shortLabel: string;
    }[] = FONT_FAMILIES_LIST.map((font) => ({
      value: font.key,
      label: (
        <span style={{ fontFamily: font.value }}>
          {t.has(font.label as AllKeys) ? t(font.label as AllKeys) : font.label}
        </span>
      ),
      shortLabel: t.has(font.label as AllKeys)
        ? t(font.label as AllKeys)
        : String(font.label),
    }));

    if (isCustom && value) {
      tokens.push({
        value,
        label: (
          <span style={{ fontFamily: resolveFontFamilyCss(value) }}>
            {value}
          </span>
        ),
        shortLabel: value,
      });
    }

    tokens.push({
      value: CUSTOM_FONT_FAMILY_UI_VALUE,
      label: <span>{customLabel}</span>,
      shortLabel: customLabel,
    });

    return tokens;
  }, [t, isCustom, value, customLabel]);

  const loadFont = useCallback(
    (family: string) => {
      const docs: Document[] = [];
      if (typeof document !== "undefined") docs.push(document);
      if (portal?.document && portal.document !== document) {
        docs.push(portal.document);
      }

      ensureFontsLoaded([family], docs);
    },
    [portal?.document],
  );

  const handleTokenSelect = (next: string) => {
    if (next === CUSTOM_FONT_FAMILY_UI_VALUE) {
      setPickingCustom(true);
      return;
    }

    setPickingCustom(false);
    onChange(next);
  };

  const handleCustomSelect = (family: string | undefined) => {
    if (!family) return;

    loadFont(family);
    setPickingCustom(false);
    onChange(family);
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      <Combobox
        values={tokenValues}
        value={selectValue}
        onItemSelect={handleTokenSelect}
        className={className}
        size={size}
      />
      {pickingCustom ? (
        <FontLibraryCombobox
          detail="compact"
          prioritizeSelected
          size={size}
          className={className}
          value={isCustom ? value : undefined}
          onValueChange={handleCustomSelect}
        />
      ) : null}
    </div>
  );
}

export function getFontFamilyPreviewStyle(
  value?: string | null,
): React.CSSProperties | undefined {
  if (!value || value === "INHERIT" || value === CUSTOM_FONT_FAMILY_UI_VALUE) {
    return undefined;
  }

  return { fontFamily: resolveFontFamilyCss(value) };
}
