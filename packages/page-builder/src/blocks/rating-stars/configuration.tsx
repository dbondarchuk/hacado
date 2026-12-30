"use client";

import { TextInput } from "@hacado/builder/inputs";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { RawNumberInput } from "@hacado/page-builder-base/style-inputs";
import { Checkbox } from "@hacado/ui/checkbox";
import { Label } from "@hacado/ui/label";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback } from "react";
import { MAX_STARS } from "./resolve";
import { RatingStarsProps, RatingStarsPropsDefaults } from "./schema";
import { ratingStarsShortcuts } from "./shortcuts";
import { styles } from "./styles";

function parseNumericOrTemplate(value: string): number | string {
  const trimmed = value.trim();

  if (trimmed === "") {
    return RatingStarsPropsDefaults.props.rating;
  }

  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }

  return trimmed;
}

export const RatingStarsConfiguration = deepMemo(
  ({
    data,
    setData,
    base,
    onBaseChange,
  }: ConfigurationProps<RatingStarsProps>) => {
    const t = useI18n("builder");
    const updateProps = useCallback(
      (p: unknown) =>
        setData({ ...data, props: p as RatingStarsProps["props"] }),
      [setData, data],
    );

    const updateStyle = useCallback(
      (s: unknown) =>
        setData({ ...data, style: s as RatingStarsProps["style"] }),
      [setData, data],
    );

    const rating = data.props?.rating ?? RatingStarsPropsDefaults.props.rating;
    const totalStars =
      data.props?.totalStars ?? RatingStarsPropsDefaults.props.totalStars;

    const showUnfilledStars = data.props?.showUnfilledStars !== false;

    return (
      <StylesConfigurationPanel
        styles={data.style ?? {}}
        onStylesChange={updateStyle}
        availableStyles={styles}
        shortcuts={ratingStarsShortcuts}
        base={base}
        onBaseChange={onBaseChange}
      >
        <TextInput
          label={t("pageBuilder.blocks.ratingStars.rating")}
          helperText={t("pageBuilder.blocks.ratingStars.ratingHelperText")}
          defaultValue={String(rating ?? "")}
          onChange={(value) =>
            updateProps({
              ...data.props,
              rating: parseNumericOrTemplate(value),
            })
          }
        />
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("pageBuilder.blocks.ratingStars.totalStars")}
          </label>
          <RawNumberInput
            iconLabel={<></>}
            value={typeof totalStars === "number" ? totalStars : null}
            setValue={(value: number | null) =>
              updateProps({
                ...data.props,
                totalStars: value ?? RatingStarsPropsDefaults.props.totalStars,
              })
            }
            step={1}
            min={1}
            max={MAX_STARS}
            options={[5, 10]}
            nullable
          />
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="showUnfilledStars"
            checked={showUnfilledStars}
            onCheckedChange={(checked) =>
              updateProps({
                ...data.props,
                showUnfilledStars: checked === true,
              })
            }
          />
          <Label htmlFor="showUnfilledStars">
            {t("pageBuilder.blocks.ratingStars.showUnfilledStars")}
          </Label>
        </div>
      </StylesConfigurationPanel>
    );
  },
);
