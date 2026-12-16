"use client";

import { AppSelectorInput } from "@hacado/builder/inputs";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { RawNumberInput } from "@hacado/page-builder-base/style-inputs";
import { Input } from "@hacado/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback } from "react";
import { INSTAGRAM_APP_NAME } from "../../const";
import {
  InstagramAdminKeys,
  InstagramAdminNamespace,
  instagramAdminNamespace,
} from "../../translations/types";
import { InstagramMediaContainerProps } from "./schema";

export const InstagramMediaContainerConfiguration = deepMemo(
  ({
    data,
    setData,
    base,
    onBaseChange,
    metadata,
    onMetadataChange,
  }: ConfigurationProps<InstagramMediaContainerProps>) => {
    const t = useI18n<InstagramAdminNamespace, InstagramAdminKeys>(
      instagramAdminNamespace,
    );

    const updateStyle = useCallback(
      (s: unknown) =>
        setData({
          ...data,
          style: s as InstagramMediaContainerProps["style"],
        }),
      [setData, data],
    );

    const updateProps = useCallback(
      (p: unknown) =>
        setData({
          ...data,
          props: p as InstagramMediaContainerProps["props"],
        }),
      [setData, data],
    );

    const updateMetadata = useCallback(
      (m: Record<string, any>) => onMetadataChange(m),
      [onMetadataChange],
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
          label={t("block.instagramAppId.label")}
          helperText={t("block.instagramAppId.helperText")}
          defaultValue={metadata?.instagramAppId ?? ""}
          appName={INSTAGRAM_APP_NAME}
          onChange={(value) =>
            updateMetadata({ ...metadata, instagramAppId: value })
          }
        />
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.take.label")}
          </label>
          <RawNumberInput
            iconLabel={<></>}
            value={data.props?.take ?? 10}
            setValue={(value: number | null) =>
              updateProps({ ...data.props, take: value ?? 10 })
            }
            step={1}
            min={1}
            max={20}
            options={[1, 3, 5, 10, 15, 20]}
            nullable
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.sort.label")}
          </label>
          <Select
            value={data.props?.sort ?? "newest"}
            onValueChange={(value) =>
              updateProps({ ...data.props, sort: value })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">{t("block.sort.newest")}</SelectItem>
              <SelectItem value="oldest">{t("block.sort.oldest")}</SelectItem>
              <SelectItem value="mostLiked">
                {t("block.sort.mostLiked")}
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t("block.sort.helperText")}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.mediaType.label")}
          </label>
          <Select
            value={data.props?.mediaType ?? "both"}
            onValueChange={(value) =>
              updateProps({ ...data.props, mediaType: value })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="both">{t("block.mediaType.both")}</SelectItem>
              <SelectItem value="photo">
                {t("block.mediaType.photo")}
              </SelectItem>
              <SelectItem value="video">
                {t("block.mediaType.video")}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.carousel.label")}
          </label>
          <Select
            value={data.props?.carousel ?? "slides"}
            onValueChange={(value) =>
              updateProps({ ...data.props, carousel: value })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="slides">
                {t("block.carousel.slides")}
              </SelectItem>
              <SelectItem value="cover">{t("block.carousel.cover")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.videoDisplay.label")}
          </label>
          <Select
            value={data.props?.videoDisplay ?? "video"}
            onValueChange={(value) =>
              updateProps({ ...data.props, videoDisplay: value })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="video">
                {t("block.videoDisplay.video")}
              </SelectItem>
              <SelectItem value="poster">
                {t("block.videoDisplay.poster")}
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t("block.videoDisplay.helperText")}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.query.label")}
          </label>
          <Input
            value={data.props?.query ?? ""}
            onChange={(e) =>
              updateProps({ ...data.props, query: e.target.value })
            }
            placeholder={t("block.query.helperText")}
          />
          <p className="text-xs text-muted-foreground">
            {t("block.query.helperText")}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("block.itemName.label")}
          </label>
          <Input
            value={data.props?.itemName ?? "media"}
            onChange={(e) =>
              updateProps({ ...data.props, itemName: e.target.value })
            }
          />
          <p className="text-xs text-muted-foreground">
            {t("block.itemName.helperText")}
          </p>
        </div>
      </StylesConfigurationPanel>
    );
  },
);
