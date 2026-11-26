"use client";

import React from "react";

import { useI18n } from "@hacado/i18n/client";
import type { BuilderKeys } from "@hacado/i18n/keys";
import { colors as stylingColorTokens } from "@hacado/types/configuration/styling";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Label } from "@hacado/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import {
  TooltipResponsive,
  TooltipResponsiveContent,
  TooltipResponsiveTrigger,
} from "@hacado/ui/tooltip-responsive";
import {
  EMAIL_BRAND_COLOR_FALLBACK,
  stylingColorTokenToArgKey,
  type EmailBrandColors,
} from "@hacado/utils/email-brand-colors";
import { Sketch } from "@uiw/react-color";
import { Plus } from "lucide-react";
import { useEditorArgs } from "../../../../../../documents/editor/context";
import { ResetButton } from "./reset-button";

type Props =
  | {
      nullable: true;
      label: string;
      onChange: (value: string | null) => void;
      defaultValue: string | null;
    }
  | {
      nullable?: false;
      label: string;
      onChange: (value: string) => void;
      defaultValue: string;
    };

const BRAND_SWATCHES: {
  argKey: keyof EmailBrandColors;
  token: string;
  labelKey: BuilderKeys;
}[] = stylingColorTokens.map((stylingToken) => {
  const argKey = stylingColorTokenToArgKey(stylingToken);

  return {
    argKey,
    token: `{{colors.${argKey}}}`,
    labelKey: `rte.colors.options.${stylingToken}` as BuilderKeys,
  };
});

function readBrandColors(args: Record<string, unknown>): EmailBrandColors {
  const colors = args.colors;

  if (!colors || typeof colors !== "object") {
    return EMAIL_BRAND_COLOR_FALLBACK;
  }

  return {
    ...EMAIL_BRAND_COLOR_FALLBACK,
    ...(colors as Partial<EmailBrandColors>),
  };
}

export const ColorInput: React.FC<Props> = ({
  label,
  defaultValue,
  onChange,
  nullable,
}) => {
  const t = useI18n("builder");
  const args = useEditorArgs();
  const brandColors = readBrandColors(args);
  const [value, setValue] = React.useState(defaultValue);

  React.useEffect(() => {
    setValue(defaultValue);
  }, [defaultValue]);

  const isThemeVar = typeof value === "string" && value.includes("{{");
  const themeSwatch = isThemeVar
    ? BRAND_SWATCHES.find((swatch) => swatch.token === value)
    : undefined;

  const swatchValue = themeSwatch ? brandColors[themeSwatch.argKey] : value;
  const themeTitle = themeSwatch ? t(themeSwatch.labelKey) : undefined;

  const commit = (next: string | null) => {
    setValue(next);
    onChange(next as never);
  };

  const renderOpenButton = () => {
    if (swatchValue) {
      return (
        <Button
          variant="ghost"
          size="icon"
          className="border border-secondary"
          style={{ background: swatchValue }}
          title={themeTitle}
        />
      );
    }

    return (
      <Button
        variant="ghost"
        size="icon"
        className="bg-background border border-secondary"
        title={themeTitle}
      >
        <Plus size={16} />
      </Button>
    );
  };

  return (
    <div className="items-start">
      <div className="flex flex-col gap-2">
        <Label>{label}</Label>
        <div className="flex w-full">
          <Popover>
            <div className="flex flex-row gap-1">
              <PopoverTrigger asChild>{renderOpenButton()}</PopoverTrigger>
              {nullable && (
                <ResetButton
                  onClick={() => {
                    commit(null);
                  }}
                />
              )}
            </div>
            <PopoverContent className="w-[280px] flex flex-col gap-2 p-2">
              <Sketch
                color={swatchValue || "#0F172A"}
                disableAlpha
                presetColors={false}
                className="!shadow-none"
                style={{ width: "100%" }}
                onChange={(c) => {
                  commit(c.hex);
                }}
              />
              <div className="flex flex-col gap-1.5">
                <p className="text-xs text-muted-foreground px-0.5">
                  {t("emailBuilder.common.styleInputs.brandColors")}
                </p>
                <div className="flex flex-wrap justify-between gap-1">
                  {BRAND_SWATCHES.map((swatch) => {
                    const hex = brandColors[swatch.argKey];
                    const selected =
                      value === swatch.token ||
                      (!isThemeVar &&
                        typeof value === "string" &&
                        value.toUpperCase() === hex.toUpperCase());

                    return (
                      <TooltipResponsive key={swatch.token}>
                        <TooltipResponsiveTrigger>
                          <button
                            type="button"
                            className={cn(
                              "size-6 shrink-0 rounded border border-border transition-transform hover:scale-110",
                              selected &&
                                "ring-2 ring-primary ring-offset-1 ring-offset-background scale-105",
                            )}
                            style={{ backgroundColor: hex }}
                            onClick={() => commit(swatch.token)}
                            aria-label={t(swatch.labelKey)}
                          />
                        </TooltipResponsiveTrigger>
                        <TooltipResponsiveContent>
                          {t(swatch.labelKey)}
                        </TooltipResponsiveContent>
                      </TooltipResponsive>
                    );
                  })}
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </div>
  );
};
