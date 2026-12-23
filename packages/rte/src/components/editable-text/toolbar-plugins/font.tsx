"use client";

import { FontLibraryCombobox } from "@hacado/ui-admin/font-library-combobox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Input } from "@hacado/ui/input";
import { ToolbarButton } from "@hacado/ui/toolbar";
import { Type, TypeOutline } from "lucide-react";
import { FONT_FAMILIES } from "../../../plugins/fontFamily/toolbar";

import type {
  ToolbarGroupSpec,
  ToolbarPluginContext,
} from "../toolbar-context";

export function createFontToolbarGroup(
  context: ToolbarPluginContext,
): ToolbarGroupSpec {
  const {
    selectedStyles,
    t,
    popupId,
    openFontMenu,
    restoreFontSelectionOnCloseRef,
    fontSizeDraftRef,
    fontSizeDirtyRef,
    setFontSizeDraft,
    commitFontSizeRef,
    restoreEditorSelection,
    setOpenFontMenu,
    fontSizeTriggerRef,
    fontSizePresetPointerRef,
    fontSizeInputRef,
    fontSizeDraft,
    fontSizeTimerRef,
    fontSizeStepKeyRef,
    inlineStyle,
    allowCatalogFonts,
    fontLibraryRef,
    catalogFont,
    fontSize,
    fontFamily,
    fontWeight,
    normalizeFamily,
    familyOption,
    customFamily,
    customSelected,
    menuViewportStyle,
  } = context;

  return {
    key: "font",
    items: [
      {
        key: "fontSize",
        content: (
          <DropdownMenu
            open={openFontMenu === "size"}
            onOpenChange={(open) => {
              if (open) {
                restoreFontSelectionOnCloseRef.current = true;
                const draft = fontSize?.endsWith("px")
                  ? String(Number.parseFloat(fontSize))
                  : "";

                fontSizeDraftRef.current = draft;
                fontSizeDirtyRef.current = false;
                setFontSizeDraft(draft);
              } else {
                commitFontSizeRef.current();
                if (restoreFontSelectionOnCloseRef.current) {
                  restoreEditorSelection();
                }
              }

              setOpenFontMenu(open ? "size" : null);
            }}
            modal={false}
          >
            <DropdownMenuTrigger asChild>
              <ToolbarButton
                ref={fontSizeTriggerRef}
                size="sm"
                aria-label={t("rte.plugins.fontSize.toolbar")}
                className="h-7 px-2 font-mono text-xs"
                tooltip={t("rte.plugins.fontSize.toolbar")}
              >
                {fontSize ?? t("rte.common.size")}
              </ToolbarButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              style={menuViewportStyle}
              data-rte-popup={popupId}
              className="max-h-64 overflow-y-auto"
              onCloseAutoFocus={(event) => event.preventDefault()}
              onPointerDownCapture={(event) => {
                fontSizePresetPointerRef.current = !!(
                  event.target as Element
                ).closest('[role="menuitem"], [role="menuitemcheckbox"]');
              }}
            >
              <div className="p-2">
                <Input
                  ref={fontSizeInputRef}
                  aria-label={t("rte.plugins.fontSize.toolbar")}
                  type="number"
                  min={1}
                  max={300}
                  h="xs"
                  className="w-20"
                  value={fontSizeDraft}
                  onChange={(event) => {
                    fontSizeDraftRef.current = event.currentTarget.value;
                    fontSizeDirtyRef.current = true;
                    setFontSizeDraft(event.currentTarget.value);
                    if (fontSizeTimerRef.current) {
                      clearTimeout(fontSizeTimerRef.current);
                    }

                    const nativeEvent = event.nativeEvent as InputEvent;
                    if (
                      fontSizeStepKeyRef.current ||
                      (nativeEvent.type === "input" && !nativeEvent.inputType)
                    ) {
                      commitFontSizeRef.current();
                    } else if (event.currentTarget.value) {
                      fontSizeTimerRef.current = setTimeout(
                        () => commitFontSizeRef.current(),
                        1000,
                      );
                    }
                  }}
                  onFocus={() => {
                    fontSizePresetPointerRef.current = false;
                  }}
                  onBlur={(event) => {
                    fontSizeStepKeyRef.current = false;
                    const next = event.relatedTarget as Element | null;
                    if (
                      !fontSizePresetPointerRef.current &&
                      !next?.closest?.(
                        '[role="menuitem"], [role="menuitemcheckbox"]',
                      )
                    ) {
                      commitFontSizeRef.current();
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                      fontSizeStepKeyRef.current = true;
                    }

                    if (event.key === "Enter") {
                      event.preventDefault();
                      commitFontSizeRef.current();
                      setOpenFontMenu(null);
                      restoreEditorSelection();
                    }

                    if (event.key !== "Escape" && event.key !== "Tab") {
                      event.stopPropagation();
                    }
                  }}
                  onKeyUp={(event) => {
                    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                      fontSizeStepKeyRef.current = false;
                    }

                    event.stopPropagation();
                  }}
                />
              </div>
              <DropdownMenuCheckboxItem
                checked={!fontSize}
                onSelect={() => {
                  fontSizeDirtyRef.current = false;
                  if (fontSizeTimerRef.current) {
                    clearTimeout(fontSizeTimerRef.current);
                    fontSizeTimerRef.current = null;
                  }

                  inlineStyle("fontSize", "");
                }}
              >
                {t("rte.common.inherit")}
              </DropdownMenuCheckboxItem>
              {[12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72].map((size) => (
                <DropdownMenuCheckboxItem
                  key={size}
                  checked={
                    selectedStyles.fontSize?.includes(`${size}px`) ?? false
                  }
                  onSelect={() => {
                    fontSizeDirtyRef.current = false;
                    if (fontSizeTimerRef.current) {
                      clearTimeout(fontSizeTimerRef.current);
                      fontSizeTimerRef.current = null;
                    }

                    inlineStyle("fontSize", `${size}px`);
                  }}
                >
                  {size}px
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
      {
        key: "fontFamily",
        content: (
          <DropdownMenu
            open={openFontMenu === "family"}
            onOpenChange={(open) => setOpenFontMenu(open ? "family" : null)}
            modal={false}
          >
            <DropdownMenuTrigger asChild>
              <ToolbarButton
                size="sm"
                aria-label={t("rte.plugins.fontFamily.toolbar")}
                className="h-7 px-2"
                tooltip={t("rte.plugins.fontFamily.toolbar")}
              >
                <Type className="size-4" />
                {fontFamily && (
                  <span className="max-w-24 truncate text-xs">
                    {familyOption
                      ? t(familyOption.label)
                      : fontFamily.split(",")[0].replace(/["']/g, "")}
                  </span>
                )}
              </ToolbarButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              data-rte-popup={popupId}
              className="max-h-72 min-w-56 overflow-y-auto"
              style={{
                minWidth: "min(14rem, calc(100vw - 16px))",
                maxWidth: "calc(100vw - 16px)",
              }}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              {FONT_FAMILIES.map((font) => (
                <DropdownMenuCheckboxItem
                  key={font.name}
                  checked={
                    selectedStyles.fontFamily?.some(
                      (value) =>
                        normalizeFamily(value) === normalizeFamily(font.value),
                    ) ?? false
                  }
                  onSelect={() => inlineStyle("fontFamily", font.value)}
                  style={
                    font.value !== "inherit" ? { fontFamily: font.value } : {}
                  }
                >
                  {t(font.label)}
                </DropdownMenuCheckboxItem>
              ))}
              {allowCatalogFonts && (
                <div className="border-t">
                  <DropdownMenuCheckboxItem
                    checked={!!customSelected}
                    onSelect={(event) => {
                      event.preventDefault();
                      fontLibraryRef.current
                        ?.querySelector<HTMLButtonElement>('[role="combobox"]')
                        ?.click();
                    }}
                  >
                    {t("rte.plugins.fontFamily.options.custom")}
                  </DropdownMenuCheckboxItem>
                  <div ref={fontLibraryRef} className="p-2 pt-1">
                    <FontLibraryCombobox
                      detail="compact"
                      prioritizeSelected
                      size="xs"
                      className="w-full"
                      popoverStyle={{
                        maxWidth: "calc(100vw - 16px)",
                        minWidth: 0,
                        overflowX: "auto",
                      }}
                      value={customFamily}
                      onValueChange={catalogFont}
                    />
                  </div>
                </div>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
      {
        key: "fontWeight",
        content: (
          <DropdownMenu
            open={openFontMenu === "weight"}
            onOpenChange={(open) => setOpenFontMenu(open ? "weight" : null)}
            modal={false}
          >
            <DropdownMenuTrigger asChild>
              <ToolbarButton
                size="sm"
                aria-label={t("rte.plugins.fontWeight.toolbar")}
                className="h-7 px-2"
                tooltip={t("rte.plugins.fontWeight.toolbar")}
              >
                <TypeOutline className="size-4" />
                {fontWeight && <span className="text-xs">{fontWeight}</span>}
              </ToolbarButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              style={menuViewportStyle}
              data-rte-popup={popupId}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              {(
                [
                  "thin",
                  "extraLight",
                  "light",
                  "regular",
                  "medium",
                  "semiBold",
                  "bold",
                  "extraBold",
                  "black",
                ] as const
              ).map((name, index) => (
                <DropdownMenuCheckboxItem
                  key={name}
                  checked={
                    selectedStyles.fontWeight?.includes(
                      String((index + 1) * 100),
                    ) ?? false
                  }
                  onSelect={() =>
                    inlineStyle("fontWeight", String((index + 1) * 100))
                  }
                >
                  {t(`rte.plugins.fontWeight.options.${name}`)} (
                  {(index + 1) * 100})
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
  };
}
