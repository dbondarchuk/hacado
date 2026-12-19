"use client";

import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import {
  backgroundColorStyle,
  COLORS,
  colorStyle,
  fontFamilyStyle,
} from "@hacado/page-builder-base/style";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { Label } from "@hacado/ui/label";
import { Switch } from "@hacado/ui/switch";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback } from "react";
import { PageLayoutDefaultProps, PageLayoutProps } from "./schema";

export const PageLayoutConfiguration = deepMemo(
  ({ data, setData }: ConfigurationProps<PageLayoutProps>) => {
    const t = useI18n("builder");
    const updateData = useCallback(
      (d: unknown) => setData(d as PageLayoutProps),
      [setData],
    );

    return (
      <>
        {data.templateStyling && (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {t("pageBuilder.blocks.pageLayout.templateStyles")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("pageBuilder.blocks.pageLayout.templateStylesDescription")}
              </p>
            </div>
            <label className="flex items-center justify-between gap-3">
              <span className="text-sm">
                {t("pageBuilder.blocks.pageLayout.includeHeaderFooter")}
              </span>
              <Switch
                checked={!!data.templateStylingIncludesChrome}
                onCheckedChange={(templateStylingIncludesChrome) =>
                  updateData({ ...data, templateStylingIncludesChrome })
                }
              />
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                updateData({
                  ...data,
                  templateStyling: undefined,
                  templateStylingIncludesChrome: undefined,
                })
              }
            >
              {t("pageBuilder.blocks.pageLayout.useBusinessStyles")}
            </Button>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label>{t("pageBuilder.styles.properties.backgroundColor")}</Label>
          <backgroundColorStyle.component
            value={data.backgroundColor ?? COLORS.background.value}
            onChange={(backgroundColor) =>
              updateData({ ...data, backgroundColor })
            }
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label>{t("pageBuilder.styles.properties.fontFamily")}</Label>
          <fontFamilyStyle.component
            value={data.fontFamily}
            onChange={(fontFamily) => updateData({ ...data, fontFamily })}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label>{t("pageBuilder.styles.properties.color")}</Label>
          <colorStyle.component
            value={data.textColor ?? COLORS.foreground.value}
            onChange={(textColor) => updateData({ ...data, textColor })}
          />
        </div>
        <div className="flex items-center gap-2 flex-1">
          <Checkbox
            id="fullWidth"
            checked={data.fullWidth ?? PageLayoutDefaultProps.fullWidth}
            onCheckedChange={(fullWidth) => updateData({ ...data, fullWidth })}
          />
          <Label htmlFor="fullWidth">
            {t("pageBuilder.blocks.pageLayout.fullWidth")}
          </Label>
        </div>
      </>
    );
  },
);
