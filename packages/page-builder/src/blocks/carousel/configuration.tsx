"use client";

import { SliderInput } from "@hacado/builder/inputs";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { Checkbox } from "@hacado/ui/checkbox";
import { Label } from "@hacado/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { deepMemo } from "@hacado/ui/utils";
import { Repeat1 } from "lucide-react";
import { useCallback } from "react";
import { CarouselProps } from "./schema";
import { carouselShortcuts } from "./shortcuts";
import { styles } from "./styles";

export const CarouselConfiguration = deepMemo(
  ({
    data,
    setData,
    base,
    onBaseChange,
  }: ConfigurationProps<CarouselProps>) => {
    const updateProps = useCallback(
      (p: unknown) => setData({ ...data, props: p as CarouselProps["props"] }),
      [setData, data],
    );

    const updateStyle = useCallback(
      (s: unknown) => setData({ ...data, style: s as CarouselProps["style"] }),
      [setData, data],
    );

    const t = useI18n("builder");

    return (
      <StylesConfigurationPanel
        styles={data.style ?? {}}
        onStylesChange={updateStyle}
        availableStyles={styles}
        shortcuts={carouselShortcuts}
        base={base}
        onBaseChange={onBaseChange}
      >
        {/* TODO: fix support for vertical orientation */}
        {/* <SelectInput
        label={t("pageBuilder.blocks.carousel.orientation.label")}
        options={[
          {
            value: "horizontal",
            label: t("pageBuilder.blocks.carousel.orientation.horizontal"),
          },
          {
            value: "vertical",
            label: t("pageBuilder.blocks.carousel.orientation.vertical"),
          },
        ]}
        defaultValue={data.props.orientation ?? "horizontal"}
        onChange={(orientation) =>
          updateData({ ...data, props: { ...data.props, orientation } })
        }
      /> */}
        <div className="flex items-center gap-2 flex-1">
          <Checkbox
            id="navigation"
            checked={!!data.props.navigation}
            onCheckedChange={(navigation) =>
              updateProps({ ...data.props, navigation })
            }
          />
          <Label htmlFor="navigation">
            {t("pageBuilder.blocks.carousel.navigation")}
          </Label>
        </div>
        {data.props.navigation && (
          <div className="flex flex-col gap-1.5 flex-1">
            <Label htmlFor="navigationPlacement">
              {t("pageBuilder.blocks.carousel.navigationPlacement")}
            </Label>
            <Select
              value={
                data.props.navigationPlacement === "below" ? "below" : "overlay"
              }
              onValueChange={(navigationPlacement) =>
                updateProps({
                  ...data.props,
                  navigationPlacement:
                    navigationPlacement === "below" ? "below" : "overlay",
                })
              }
            >
              <SelectTrigger id="navigationPlacement" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="overlay">
                  {t("pageBuilder.blocks.carousel.navigationOverlay")}
                </SelectItem>
                <SelectItem value="below">
                  {t("pageBuilder.blocks.carousel.navigationBelow")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="flex items-center gap-2 flex-1">
          <Checkbox
            id="loop"
            checked={!!data.props.loop}
            onCheckedChange={(loop) => updateProps({ ...data.props, loop })}
          />
          <Label htmlFor="loop">{t("pageBuilder.blocks.carousel.loop")}</Label>
        </div>
        <div className="flex items-center gap-2 flex-1">
          <Checkbox
            id="scale"
            checked={!!data.props.scale}
            onCheckedChange={(scale) => updateProps({ ...data.props, scale })}
          />
          <Label htmlFor="scale">
            {t("pageBuilder.blocks.carousel.scale")}
          </Label>
        </div>
        <div className="flex flex-col gap-1.5 flex-1">
          <Label htmlFor="align">
            {t("pageBuilder.blocks.carousel.align")}
          </Label>
          <Select
            value={data.props.align === "center" ? "center" : "start"}
            onValueChange={(align) =>
              updateProps({
                ...data.props,
                align: align === "center" ? "center" : "start",
              })
            }
          >
            <SelectTrigger id="align" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="start">
                {t("pageBuilder.blocks.carousel.alignStart")}
              </SelectItem>
              <SelectItem value="center">
                {t("pageBuilder.blocks.carousel.alignCenter")}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 flex-1">
          <Checkbox
            id="autoPlay"
            checked={!!data.props.autoPlay}
            onCheckedChange={(checked) =>
              updateProps({ ...data.props, autoPlay: checked ? 5 : null })
            }
          />
          <Label htmlFor="autoPlay">
            {t("pageBuilder.blocks.carousel.autoPlay")}
          </Label>
        </div>
        {data.props.autoPlay && (
          <SliderInput
            defaultValue={data.props.autoPlay}
            onChange={(value) =>
              updateProps({ ...data.props, autoPlay: value })
            }
            label={t("pageBuilder.blocks.carousel.autoPlaySpeed")}
            iconLabel={<Repeat1 />}
            units={t("pageBuilder.blocks.carousel.autoPlaySeconds")}
            min={1}
            max={30}
            step={1}
          />
        )}
      </StylesConfigurationPanel>
    );
  },
);
