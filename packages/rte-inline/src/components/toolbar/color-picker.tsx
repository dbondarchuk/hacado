"use client";

import { useI18n } from "@hacado/i18n/client";
import type { BuilderKeys } from "@hacado/i18n/keys";
import { colors } from "@hacado/types/configuration/styling";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import { ToolbarButton } from "@hacado/ui/toolbar";
import {
  TooltipResponsive,
  TooltipResponsiveContent,
  TooltipResponsiveTrigger,
} from "@hacado/ui/tooltip-responsive";
import { Sketch } from "@uiw/react-color";
import { Plus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  isCustomHexColor,
  readRecentColors,
  RECENT_COLOR_SLOTS,
  rememberRecentColor,
} from "./recent-colors";

export const PRESET_GRID_COLUMNS = 8;

export const COLOR_NAMES = colors;

export const COLORS: Record<
  (typeof COLOR_NAMES)[number],
  { label: BuilderKeys; value: string }
> = COLOR_NAMES.reduce(
  (map, color) => ({
    ...map,
    [color]: {
      label: `rte.colors.options.${color}` satisfies BuilderKeys,
      value: `hsl(var(--value-${color}-color))`,
    },
  }),
  {} as Record<
    (typeof COLOR_NAMES)[number],
    { label: BuilderKeys; value: string }
  >,
);

export const FIXED_PRESET_COLORS = [
  {
    value: "#ffffff",
    label: "rte.colors.options.white" satisfies BuilderKeys,
  },
  {
    value: "#000000",
    label: "rte.colors.options.black" satisfies BuilderKeys,
  },
  {
    value: "#2563eb",
    label: "rte.colors.options.blue" satisfies BuilderKeys,
  },
  {
    value: "#16a34a",
    label: "rte.colors.options.green" satisfies BuilderKeys,
  },
  // {
  //   value: "#eab308",
  //   label: "rte.colors.options.yellow" satisfies BuilderKeys,
  // },
] as const;

function normalizeColor(color: string | undefined) {
  if (!color || typeof document === "undefined") return color;

  const element = document.createElement("span");
  element.style.color = color;
  return element.style.color || color;
}

export interface ColorPickerButtonProps {
  mark: string;
  active?: boolean;
  onChange: (color: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose: () => void;
  icon: React.ComponentType<{ className?: string }>;
  tooltip: string;
  contentRef: (element: HTMLDivElement | null) => void;
  color: string | undefined;
}

function ColorSwatch({
  color,
  label,
  selected,
  onPick,
}: {
  color: string;
  label: BuilderKeys;
  selected: boolean;
  onPick: () => void;
}) {
  const t = useI18n("builder");
  return (
    <TooltipResponsive>
      <TooltipResponsiveTrigger>
        <button
          type="button"
          className={cn(
            "size-6 max-w-full rounded border border-border transition-transform hover:scale-110",
            selected &&
              "ring-2 ring-primary ring-offset-1 ring-offset-background scale-105",
          )}
          style={{ backgroundColor: color }}
          onClick={onPick}
          aria-label={t(label)}
        />
      </TooltipResponsiveTrigger>
      <TooltipResponsiveContent>{t(label)}</TooltipResponsiveContent>
    </TooltipResponsive>
  );
}

function RecentColorPlaceholder() {
  const t = useI18n("builder");
  return (
    <TooltipResponsive>
      <TooltipResponsiveTrigger>
        <div
          className="size-6 max-w-full rounded border border-dashed border-muted-foreground/50 flex items-center justify-center"
          aria-hidden
        >
          <Plus className="size-3 text-muted-foreground/70" strokeWidth={2} />
        </div>
      </TooltipResponsiveTrigger>
      <TooltipResponsiveContent>
        {t("rte.colors.recentEmpty")}
      </TooltipResponsiveContent>
    </TooltipResponsive>
  );
}

export const ColorPickerButton = ({
  mark,
  active,
  onChange,
  open,
  onOpenChange,
  onClose,
  icon: Icon,
  tooltip,
  contentRef,
  color: currentColor,
}: ColorPickerButtonProps) => {
  const t = useI18n("builder");
  const [recentColors, setRecentColors] = useState<string[]>(readRecentColors);

  const [sketchColor, setSketchColor] = useState<string | undefined>(
    currentColor,
  );

  useEffect(() => {
    setSketchColor(currentColor);
  }, [currentColor, open]);

  const applyColor = useCallback(
    (next: string, options?: { rememberCustom?: boolean }) => {
      if (options?.rememberCustom && isCustomHexColor(next)) {
        setRecentColors(rememberRecentColor(next));
      }

      onChange(next);
    },
    [onChange],
  );

  const recentSlots = Array.from(
    { length: RECENT_COLOR_SLOTS },
    (_, i) => recentColors[i] ?? null,
  );

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <ToolbarButton
          size="sm"
          className="relative h-7 w-7 p-0"
          aria-label={tooltip}
          tooltip={tooltip}
          pressed={active}
        >
          <Icon className="h-3.5 w-3.5" />
          {currentColor && (
            <span
              aria-hidden
              className="absolute bottom-0.5 left-1 right-1 h-0.5 rounded"
              style={{ backgroundColor: currentColor }}
            />
          )}
        </ToolbarButton>
      </PopoverTrigger>
      <PopoverContent
        ref={contentRef}
        className="border-none w-min p-0 flex flex-col gap-2"
        style={{
          maxWidth: "calc(100vw - 16px)",
          maxHeight: "calc(100vh - 16px)",
          overflow: "auto",
        }}
        align="start"
      >
        <Sketch
          color={sketchColor || undefined}
          disableAlpha
          onChange={(c) => {
            setSketchColor(c.hex);
          }}
          presetColors={false}
          className="!shadow-none"
          style={{ width: "min(218px, calc(100vw - 16px))" }}
        />
        <div className="px-1">
          <Button
            variant="outline"
            size="xs"
            className="w-full text-xs"
            disabled={!sketchColor || sketchColor === currentColor}
            onClick={() => {
              if (!sketchColor) return;

              applyColor(sketchColor, { rememberCustom: true });
            }}
          >
            {t("rte.common.apply")}
          </Button>
        </div>
        <div className="p-1 bg-card rounded-sm flex flex-col gap-2">
          <div
            className="grid gap-0.5 justify-items-center"
            style={{
              gridTemplateColumns: `repeat(${PRESET_GRID_COLUMNS}, minmax(0, 1fr))`,
            }}
          >
            <TooltipResponsive>
              <TooltipResponsiveTrigger>
                <button
                  className="size-6 max-w-full rounded border border-dashed border-muted-foreground/50 flex items-center justify-center"
                  aria-label={t("rte.common.clear")}
                  onClick={() => applyColor("inherit")}
                >
                  <X
                    className="size-3 text-muted-foreground/70"
                    strokeWidth={2}
                  />
                </button>
              </TooltipResponsiveTrigger>
              <TooltipResponsiveContent>
                {t("rte.common.clear")}
              </TooltipResponsiveContent>
            </TooltipResponsive>
            {Object.values(COLORS).map(({ value: color, label }) => (
              <ColorSwatch
                key={color}
                color={color}
                label={label}
                selected={
                  normalizeColor(color) === normalizeColor(currentColor)
                }
                onPick={() => applyColor(color)}
              />
            ))}
            {FIXED_PRESET_COLORS.map(({ value: color, label }) => (
              <ColorSwatch
                key={color}
                color={color}
                label={label}
                selected={
                  normalizeColor(color) === normalizeColor(currentColor)
                }
                onPick={() => applyColor(color)}
              />
            ))}
            {recentSlots.map((color, index) =>
              color ? (
                <ColorSwatch
                  key={`recent-${color}`}
                  color={color}
                  label={"rte.colors.options.custom" satisfies BuilderKeys}
                  selected={
                    normalizeColor(color) === normalizeColor(currentColor)
                  }
                  onPick={() => applyColor(color)}
                />
              ) : (
                <RecentColorPlaceholder key={`recent-empty-${index}`} />
              ),
            )}
          </div>
          {/* <Button
            variant="outline"
            size="xs"
            className="w-full text-xs"
            onClick={() => {
              applyColor("inherit");
            }}
          >
            {t("rte.common.clear")}
          </Button> */}
        </div>
      </PopoverContent>
    </Popover>
  );
};
