"use client";

import { useI18n } from "@hacado/i18n/client";
import type { BuilderKeys } from "@hacado/i18n/keys";
import { fontName, fontsOptions } from "@hacado/types/configuration/styling";
import { FontLibraryCombobox } from "@hacado/ui-admin/font-library-combobox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  useOpenState,
} from "@hacado/ui/dropdown-menu";
import { ToolbarButton } from "@hacado/ui/toolbar";
import { buildGoogleFontsUrl } from "@hacado/utils/fonts";
import { Type } from "lucide-react";
import { useCallback, useState } from "react";
import { useRTEContext } from "../../context/rte-context";
import {
  monospaceFontFamily,
  normalizeFontFamily,
} from "../../lib/text-format-styles";

export const FONT_FAMILIES: {
  name: string;
  label: BuilderKeys;
  value: string;
}[] = [
  {
    name: "INHERIT",
    label: "rte.plugins.fontFamily.options.inherit",
    value: "inherit",
  },
  {
    name: "PRIMARY",
    label: "rte.plugins.fontFamily.options.primary",
    value: "var(--font-primary-value)",
  },
  {
    name: "SECONDARY",
    label: "rte.plugins.fontFamily.options.secondary",
    value: "var(--font-secondary-value)",
  },
  {
    name: "TERTIARY",
    label: "rte.plugins.fontFamily.options.tertiary",
    value: "var(--font-tertiary-value)",
  },
  {
    name: "MODERN_SANS",
    label: "rte.plugins.fontFamily.options.modernSans",
    value: '"Helvetica Neue", "Arial Nova", "Nimbus Sans", Arial, sans-serif',
  },
  {
    name: "BOOK_SANS",
    label: "rte.plugins.fontFamily.options.bookSans",
    value: 'Optima, Candara, "Noto Sans", source-sans-pro, sans-serif',
  },
  {
    name: "ORGANIC_SANS",
    label: "rte.plugins.fontFamily.options.organicSans",
    value:
      'Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif',
  },
  {
    name: "GEOMETRIC_SANS",
    label: "rte.plugins.fontFamily.options.geometricSans",
    value:
      'Avenir, "Avenir Next LT Pro", Montserrat, Corbel, "URW Gothic", source-sans-pro, sans-serif',
  },
  {
    name: "HEAVY_SANS",
    label: "rte.plugins.fontFamily.options.heavySans",
    value:
      'Bahnschrift, "DIN Alternate", "Franklin Gothic Medium", "Nimbus Sans Narrow", sans-serif-condensed, sans-serif',
  },
  {
    name: "ROUNDED_SANS",
    label: "rte.plugins.fontFamily.options.roundedSans",
    value:
      'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT Bold", Calibri, source-sans-pro, sans-serif',
  },
  {
    name: "MODERN_SERIF",
    label: "rte.plugins.fontFamily.options.modernSerif",
    value: 'Charter, "Bitstream Charter", "Sitka Text", Cambria, serif',
  },
  {
    name: "BOOK_SERIF",
    label: "rte.plugins.fontFamily.options.bookSerif",
    value:
      '"Iowan Old Style", "Palatino Linotype", "URW Palladio L", P052, serif',
  },
  {
    name: "MONOSPACE",
    label: "rte.plugins.fontFamily.options.monospace",
    value: monospaceFontFamily,
  },
];

const CATEGORY_FALLBACK: Record<string, string> = {
  "sans-serif": "sans-serif",
  display: "sans-serif",
  serif: "serif",
  handwriting: "cursive",
  monospace: "monospace",
};

function isCatalogFont(value: string) {
  return fontName.safeParse(value).success;
}

function resolveCatalogCss(family: string) {
  const category = fontsOptions[family]?.category;
  const fallback = CATEGORY_FALLBACK[category ?? ""] ?? "sans-serif";
  return `'${family}', ${fallback}`;
}

function ensureCatalogFontLoaded(family: string) {
  if (typeof document === "undefined") return;

  const selector = `link[data-hacado-font="${CSS.escape(family)}"]`;
  if (document.head.querySelector(selector)) return;

  const href = buildGoogleFontsUrl(family);
  if (!href.includes("family=")) return;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.hacadoFont = family;
  document.head.appendChild(link);
}

function activeIsCustom(active?: string) {
  if (!active || active === "inherit") return false;
  if (
    FONT_FAMILIES.some(
      (font) => normalizeFontFamily(font.value) === normalizeFontFamily(active),
    )
  ) {
    return false;
  }

  const first = active
    .split(",")[0]
    ?.replace(/^["']|["']$/g, "")
    .trim();

  return !!first && isCatalogFont(first);
}

export function activeCustomFamily(active?: string) {
  if (!active) return undefined;
  if (isCatalogFont(active)) return active;

  const first = active
    .split(",")[0]
    ?.trim()
    .replace(/^["']|["']$/g, "");

  return first && isCatalogFont(first) ? first : undefined;
}

export function FontFamilyToolbarButton() {
  const context = useRTEContext();
  const { marks: activeMarks } = context.getActiveMarks();
  const t = useI18n("builder");
  const allowCatalogFonts = !!context.allowCatalogFonts;
  const isCustom = allowCatalogFonts && activeIsCustom(activeMarks.fontFamily);
  const [pickingCustom, setPickingCustom] = useState(false);
  const openState = useOpenState();
  const showCustomPicker = pickingCustom || isCustom;

  const handleCheckedChange = async (value: string) => {
    await context.restoreSelection();
    context.applyFormat("fontFamily", value);
  };

  const handleOpenChange = useCallback(
    (next = !openState.open) => {
      openState.onOpenChange(next);

      if (!next) setPickingCustom(false);
    },
    [openState],
  );

  const handlePopoverContentRef = useCallback(
    (element: HTMLElement | null) => {
      if (context.registerPopoverRef) {
        return context.registerPopoverRef(element);
      }
    },
    [context.registerPopoverRef],
  );

  const keepOpenForNestedPicker = useCallback(
    (event: Event) => {
      if (!showCustomPicker) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-radix-popper-content-wrapper]")) {
        event.preventDefault();
      }
    },
    [showCustomPicker],
  );

  if (context.disabledFeatures?.includes("fontFamily")) return null;

  return (
    <DropdownMenu
      modal={false}
      open={openState.open}
      onOpenChange={handleOpenChange}
    >
      <DropdownMenuTrigger asChild>
        <ToolbarButton
          size="sm"
          className="h-7 w-7 p-0"
          tooltip={t("rte.plugins.fontFamily.toolbar")}
          pressed={
            !!activeMarks.fontFamily && activeMarks.fontFamily !== "inherit"
          }
        >
          <Type className="h-3.5 w-3.5" />
        </ToolbarButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        ref={handlePopoverContentRef}
        className="min-w-[220px]"
        onPointerDownOutside={keepOpenForNestedPicker}
        onFocusOutside={keepOpenForNestedPicker}
        onInteractOutside={keepOpenForNestedPicker}
      >
        {FONT_FAMILIES.map((font) => (
          <DropdownMenuCheckboxItem
            key={font.value}
            checked={
              (!isCustom &&
                !pickingCustom &&
                (normalizeFontFamily(activeMarks.fontFamily ?? "") ===
                  normalizeFontFamily(font.value) ||
                  (!activeMarks.fontFamily && font.value === "inherit"))) ||
              false
            }
            onCheckedChange={() => {
              setPickingCustom(false);
              void handleCheckedChange(font.value);
            }}
            style={font.value !== "inherit" ? { fontFamily: font.value } : {}}
          >
            {t.has(font.label as any) ? t(font.label as any) : font.label}
          </DropdownMenuCheckboxItem>
        ))}
        {allowCatalogFonts ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              checked={isCustom || pickingCustom}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={() => setPickingCustom(true)}
            >
              {t("rte.plugins.fontFamily.options.custom")}
            </DropdownMenuCheckboxItem>
            {showCustomPicker ? (
              <div className="px-2 pb-2 pt-1">
                <FontLibraryCombobox
                  detail="compact"
                  prioritizeSelected
                  size="xs"
                  className="w-full"
                  value={activeCustomFamily(activeMarks.fontFamily)}
                  onValueChange={(family) => {
                    if (!family) return;

                    ensureCatalogFontLoaded(family);
                    setPickingCustom(false);
                    void handleCheckedChange(resolveCatalogCss(family));
                    handleOpenChange(false);
                  }}
                />
              </div>
            ) : null}
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
