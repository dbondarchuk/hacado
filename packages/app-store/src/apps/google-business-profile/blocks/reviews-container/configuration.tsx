"use client";

import { AppSelectorInput, BooleanInput } from "@hacado/builder/inputs";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { RawNumberInput } from "@hacado/page-builder-base/style-inputs";
import { Checkbox } from "@hacado/ui/checkbox";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback } from "react";
import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "../../const";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../../translations/types";
import { GoogleReviewsContainerProps } from "./schema";

export const GoogleReviewsContainerConfiguration = deepMemo(
  ({
    data,
    setData,
    base,
    onBaseChange,
    metadata,
    onMetadataChange,
  }: ConfigurationProps<GoogleReviewsContainerProps>) => {
    const t = useI18n<
      GoogleBusinessProfileAdminNamespace,
      GoogleBusinessProfileAdminKeys
    >(googleBusinessProfileAdminNamespace);

    const updateStyle = useCallback(
      (s: unknown) =>
        setData({
          ...data,
          style: s as GoogleReviewsContainerProps["style"],
        }),
      [setData, data],
    );

    const updateProps = useCallback(
      (p: unknown) =>
        setData({
          ...data,
          props: p as GoogleReviewsContainerProps["props"],
        }),
      [setData, data],
    );

    return (
      <StylesConfigurationPanel
        styles={data.style ?? {}}
        onStylesChange={updateStyle}
        availableStyles={styles}
        base={base}
        onBaseChange={onBaseChange}
      >
        <AppSelectorInput
          label={t("block.gbpAppId.label")}
          helperText={t("block.gbpAppId.helperText")}
          defaultValue={metadata?.gbpAppId ?? ""}
          appName={GOOGLE_BUSINESS_PROFILE_APP_NAME}
          onChange={(value) =>
            onMetadataChange({ ...metadata, gbpAppId: value })
          }
        />
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.take.label")}
          </label>
          <RawNumberInput
            iconLabel={<></>}
            value={data.props?.take ?? 6}
            setValue={(value: number | null) =>
              updateProps({ ...data.props, take: value ?? 6 })
            }
            step={1}
            min={1}
            max={20}
            options={[3, 6, 9, 12]}
            nullable
          />
          <p className="text-xs text-muted-foreground">
            {t("block.take.helperText")}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.sort.label")}
          </label>
          <Select
            value={data.props?.sort ?? "newest"}
            onValueChange={(value) =>
              updateProps({
                ...data.props,
                sort: value as "newest" | "highest",
              })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">{t("block.sort.newest")}</SelectItem>
              <SelectItem value="highest">{t("block.sort.highest")}</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t("block.sort.helperText")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="fiveStarOnly"
            checked={!!data.props?.fiveStarOnly}
            onCheckedChange={(checked) =>
              updateProps({ ...data.props, fiveStarOnly: checked === true })
            }
          />
          <Label htmlFor="fiveStarOnly">{t("block.fiveStarOnly.label")}</Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="withTextOnly"
            checked={!!data.props?.withTextOnly}
            onCheckedChange={(checked) =>
              updateProps({ ...data.props, withTextOnly: checked === true })
            }
          />
          <Label htmlFor="withTextOnly">{t("block.withTextOnly.label")}</Label>
        </div>
        <div className="flex flex-col gap-1">
          <BooleanInput
            label={t("block.generateJsonLd.label")}
            defaultValue={data.props?.generateJsonLd !== false}
            onChange={(value) =>
              updateProps({ ...data.props, generateJsonLd: value })
            }
          />
          <p className="text-xs text-muted-foreground">
            {t("block.generateJsonLd.helperText")}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.arrayName.label")}
          </label>
          <Input
            value={data.props?.arrayName ?? "reviews"}
            onChange={(e) =>
              updateProps({ ...data.props, arrayName: e.target.value })
            }
          />
          <p className="text-xs text-muted-foreground">
            {t("block.arrayName.helperText")}
          </p>
        </div>
      </StylesConfigurationPanel>
    );
  },
);
